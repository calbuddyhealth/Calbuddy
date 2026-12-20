import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {handleSharedLife,publicProjection,applyCommunity,validOwnerCommand} from '../server/ari-shared-life.js';
const L=globalThis.AriLifeRuntime,read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const owner='11111111-1111-4111-8111-111111111111',u1='22222222-2222-4222-8222-222222222222',u2='33333333-3333-4333-8333-333333333333';
function fixture(){let s=L.create(owner,Date.now()-5000);for(let i=0;i<5;i++)s=L.step(s);return L.recordConversation(s,{work:80,gap:25,memory:1},'PRIVATE-USER-TURN');}
test('projection displays exact morphology, but not private sign codes, receipt histories, turn IDs or cognition profiles',()=>{
 let s=fixture();s=L.receiveSign(s,'t:privateword',1);s=L.revealSign(s,1);const p=publicProjection(s);
 assert.deepEqual(p.live.body,s.live.body);assert.equal(p.tick,s.tick);assert.equal(p.live.cx.h,'');assert.equal(p.live.semi.l,'');assert.equal(p.live.cx.n,0);assert.equal(p.live.cx.m,0);assert.deepEqual(p.live.cx.a,[0,0,0,0,0,0,0]);
 assert.notEqual(s.live.cx.h,'');assert.notEqual(s.live.semi.l,'');assert.doesNotMatch(JSON.stringify(p),/PRIVATE-USER-TURN|privateword/);
});
test('crowd signals affect actual bounded physiology, cognitive workload, and sign learning without shaping commands',()=>{
 let s=fixture();s={...s,energy:.5};const counts=[10000,10000,5,0,10000,20,2,30,1,5];const next=applyCommunity(s,counts,7,Date.now());
 assert.ok(next.energy>s.energy&&next.energy<=s.energy+.13);assert.ok(next.live.cx.q[0]>0&&next.live.cx.q[0]<=100);assert.ok(next.live.semi.p);assert.equal(next.tick,s.tick);assert.deepEqual(next.live.body,s.live.body);
 assert.equal(validOwnerCommand({action:'capacity',limit:1000}),true);assert.equal(validOwnerCommand({action:'capacity',limit:100000}),false);assert.equal(validOwnerCommand({action:'replace',state:s}),false);
});
test('server authenticates two visitors, projects one founder, accepts community input and denies nonowner controls',async()=>{
 const env={SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'test-secret',ARI_OWNER_USER_ID:owner,ARI_OWNER_EMAIL:'',SUPABASE_ANON_KEY:'test-anon'};
 const saved=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));Object.assign(process.env,env);const prior=globalThis.fetch;
 let row=null,totals=Array(13).fill(0),lease=null,accepted=new Set(),seed=fixture();
 const reply=(x,status=200)=>new Response(x===null?null:JSON.stringify(x),{status});
 globalThis.fetch=async(url,o={})=>{const p=new URL(url),path=p.pathname,body=o.body?JSON.parse(o.body):null;
  if(path==='/auth/v1/user'){const id=o.headers.Authorization?.split(' ')[1];return [owner,u1,u2].includes(id)?reply({id}):reply({},401);}
  if(path.endsWith('/ari_life_organisms'))return reply([{state:seed}]);
  if(path.endsWith('/ari_shared_life_state')){if(body){row??={...body,revision:0,consumed:Array(13).fill(0)};return reply(null,201);}return reply(row?[row]:[]);}
  if(path.endsWith('/ari_shared_submit_cognition')){assert.deepEqual(Object.keys(body).sort(),['p_goal','p_kind','p_tick','p_user']);if(accepted.has(body.p_user))return reply(false);accepted.add(body.p_user);totals[body.p_kind-1]++;if(row.state.tick>=body.p_tick&&row.state.tick-body.p_tick<=8)totals[9+body.p_goal]++;return reply(true);}
  if(path.endsWith('/ari_shared_submit')){if(accepted.has(body.p_user))return reply(false);accepted.add(body.p_user);totals[body.p_kind-1]++;return reply(true);}
  if(path.endsWith('/ari_shared_claim')){if(lease||!row||(!body.p_owner&&totals.every((n,i)=>n===row.consumed[i])))return reply([]);lease=body.p_token;return reply([{state:row.state,revision:row.revision,consumed:row.consumed,totals}]);}
  if(path.endsWith('/ari_shared_commit')){if(lease!==body.p_token)return reply(false);row={state:body.p_state,public_state:body.p_public,revision:row.revision+1,consumed:body.p_consumed};lease=null;return reply(true);}
  if(path.endsWith('/ari_shared_release')){lease=null;return reply(null,204);}throw Error(path);
 };
 async function invoke(method,body,token,query={}){const out={headers:{},setHeader(k,v){this.headers[k]=v;},status(s){this.code=s;return this;},json(data){this.data=data;return this;}};await handleSharedLife({method,body,query,headers:token?{authorization:'Bearer '+token}:{}},out);return out;}
 try{
  const initial=await invoke('GET');assert.equal(initial.code,200);assert.equal(initial.data.state.tick,seed.tick);assert.match(initial.headers['Cache-Control'],/s-maxage=15/);
  const refused=await invoke('POST',{op:'owner',action:'capacity',limit:1000},u1);assert.equal(refused.code,403);assert.equal(row.revision,0);
  const denied=await invoke('GET',null,u2,{owner:'1'});assert.equal(denied.code,403);
  const anon=await invoke('POST',{op:'interaction',kind:5});assert.equal(anon.code,401);
  assert.equal((await invoke('POST',{op:'cognition',kind:5,goal:4,tick:seed.tick},u1)).code,400);assert.equal((await invoke('POST',{op:'cognition',kind:5,goal:2,tick:seed.tick})).code,401);
  const a=await invoke('POST',{op:'cognition',kind:5,goal:2,tick:seed.tick,raw:'not forwarded'},u1);assert.equal(a.code,202);assert.equal(a.data.community,1);assert.ok(a.data.state.tick>seed.tick);
  const b=await invoke('POST',{op:'interaction',kind:2},u2);assert.equal(b.code,202);assert.equal(b.data.community,2);assert.ok(b.data.state.tick>a.data.state.tick);
  const view=await invoke('GET');assert.deepEqual(view.data.state.live.body,b.data.state.live.body);assert.equal(view.data.state.live.cx.h,'');
  const repeat=await invoke('POST',{op:'interaction',kind:5},u1);assert.equal(repeat.code,429);assert.equal(row.consumed.slice(0,10).reduce((x,y)=>x+y,0),2);
  const control=await invoke('POST',{op:'owner',action:'capacity',limit:1000},owner);assert.equal(control.code,200);assert.equal(AriMorphogenesis.inspect(control.data.state.live.body).limit,1000);assert.match(control.headers['Cache-Control'],/no-store/);
  const next=await invoke('GET');assert.equal(AriMorphogenesis.inspect(next.data.state.live.body).limit,1000);
  assert.equal(next.data.state.live.hab.enabled,true);
  assert.equal((await invoke('POST',{op:'owner',action:'habitat',enabled:false},u1)).code,403);
  const priorTick=row.state.tick;
  const pause=await invoke('POST',{op:'owner',action:'habitat',enabled:false},owner);assert.equal(pause.code,200);assert.equal(pause.data.state.live.hab.enabled,false);assert.equal(row.state.tick,priorTick);
  const resume=await invoke('POST',{op:'owner',action:'habitat',enabled:true},owner);assert.equal(resume.data.state.live.hab.enabled,true);assert.equal(row.state.tick,priorTick);
  const boost=await invoke('POST',{op:'owner',action:'advance',speed:100},owner);assert.equal(boost.code,200);assert.ok(boost.data.completedCycles>=1);assert.equal(row.state.tick-priorTick,boost.data.completedCycles);assert.ok(boost.data.clock.computeMs>=0&&boost.data.clock.meanCycleMs>=0);assert.ok(boost.data.clock.budgetMs<=4500);

 }finally{globalThis.fetch=prior;for(const [k,v] of Object.entries(saved))v===undefined?delete process.env[k]:process.env[k]=v;}
});
test('two frontend viewers load the same projection, send only bounded event types and cannot mutate the global organism',async()=>{
 const calls=[],p=publicProjection(fixture()),timer=new Map();let idx=0;
 const ctx=vm.createContext({console,Date,document:{hidden:false,addEventListener(){},removeEventListener(){}},setInterval:fn=>{timer.set(++idx,fn);return idx;},clearInterval:i=>timer.delete(i),setTimeout,addEventListener(){},removeEventListener(){},calbuddySupabase:{auth:{getSession:async()=>({data:{session:{access_token:'viewer-session'}}})}},AriLifeRuntime:L,AriMorphogenesis:globalThis.AriMorphogenesis,fetch:async(url,opt)=>{calls.push({url,body:opt.body});return {ok:true,json:async()=>({success:true,state:p,revision:1,community:0})};}});
 vm.runInContext(read('js/ari-shared-life-session.js'),ctx);const a=ctx.AriSharedLifeSession.open('a'),b=ctx.AriSharedLifeSession.open('b');await new Promise(setImmediate);
 assert.deepEqual(a.getState(),b.getState());assert.equal(a.setClockSpeed(100),false);assert.equal(await a.setCapacity(1000),false);assert.equal(a.recordConversation({work:80,secret:'private raw chat'},'private-turn-id'),true);await new Promise(setImmediate);
 assert.deepEqual(JSON.parse(calls.at(-1).body),{op:'interaction',kind:6});assert.doesNotMatch(JSON.stringify(calls),/private-turn-id|private raw chat/);assert.equal(b.getState().tick,p.tick);assert.equal(b.recordConversation({work:30,intent:{goal:2,tick:p.tick},secret:'never sent'},'private-second-turn'),true);await new Promise(setImmediate);assert.deepEqual(JSON.parse(calls.at(-1).body),{op:'cognition',kind:5,goal:2,tick:p.tick});assert.doesNotMatch(JSON.stringify(calls),/never sent|private-second-turn/);a.close();b.close();assert.equal(timer.size,0);
});

test('idle scheduler is secret-protected, advances exactly once, hides state, and is pausable only by the owner',async()=>{
 const env={SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'test-secret',ARI_OWNER_USER_ID:owner,ARI_OWNER_EMAIL:'',SUPABASE_ANON_KEY:'test-anon',CRON_SECRET:'test-cron-secret'};
 const saved=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));Object.assign(process.env,env);const prior=globalThis.fetch;
 const seed=fixture();let row={state:seed,public_state:publicProjection(seed),revision:0,consumed:Array(10).fill(0)},enabled=true,used=false,calls=0,lease=null,total=0;
 const reply=x=>new Response(JSON.stringify(x));
 globalThis.fetch=async(url,o={})=>{calls++;const path=new URL(url).pathname,body=o.body?JSON.parse(o.body):null;
   if(path==='/auth/v1/user')return reply({id:o.headers.Authorization.split(' ')[1]});
   if(path.endsWith('/ari_shared_life_state'))return reply([row]);
   if(path.endsWith('/ari_shared_life_background'))return reply([{enabled,total_cycles:total}]);
   if(path.endsWith('/ari_shared_background_toggle')){enabled=body.p_enabled;return reply(enabled);}
   if(path.endsWith('/ari_shared_background_claim')){if(!enabled||used)return reply([]);used=true;lease=body.p_token;return reply([{state:row.state,revision:row.revision,consumed:row.consumed,totals:row.consumed,slot:91}]);}
   if(path.endsWith('/ari_shared_background_commit')){assert.equal(body.p_slot,91);assert.equal(body.p_token,lease);assert.equal(body.p_state.tick,row.state.tick+1);row={state:body.p_state,public_state:body.p_public,revision:row.revision+1,consumed:body.p_consumed};total++;return reply(true);}
   throw Error('unexpected request '+path);
 };
 async function invoke(method,body,token,query={}){const out={headers:{},setHeader(k,v){this.headers[k]=v;},status(s){this.code=s;return this;},json(data){this.data=data;return this;}};await handleSharedLife({method,body,query,headers:token?{authorization:'Bearer '+token}:{}},out);return out;}
 try{
  const bg={background:'1'};
  assert.equal((await invoke('GET',null,null,bg)).code,401);
  assert.equal((await invoke('GET',null,'bad',bg)).code,401);assert.equal(calls,0);
  assert.equal((await invoke('POST',{},env.CRON_SECRET,bg)).code,405);
  const first=await invoke('GET',null,env.CRON_SECRET,bg);
  assert.equal(first.code,200);assert.deepEqual(first.data,{success:true,completedCycles:1,reason:'completed'});assert.equal(row.state.tick,seed.tick+1);assert.equal(row.state.live.activeCycles,seed.live.activeCycles+1);assert.equal(total,1);assert.match(first.headers['Cache-Control'],/no-store/);
  assert.equal((await invoke('GET',null,env.CRON_SECRET,bg)).data.completedCycles,0);
  assert.equal((await invoke('POST',{op:'owner',action:'background',enabled:false},u1)).code,403);assert.equal(enabled,true);
  const paused=await invoke('POST',{op:'owner',action:'background',enabled:false},owner);assert.equal(paused.code,200);assert.equal(paused.data.background.enabled,false);assert.equal(row.state.tick,seed.tick+1);
  used=false;assert.equal((await invoke('GET',null,env.CRON_SECRET,bg)).data.completedCycles,0);assert.equal(total,1);
  const resumed=await invoke('POST',{op:'owner',action:'background',enabled:true},owner);assert.equal(resumed.data.background.enabled,true);
  assert.equal((await invoke('GET',null,env.CRON_SECRET,bg)).data.completedCycles,1);assert.equal(row.state.tick,seed.tick+2);
  const cfg=JSON.parse(read('vercel.json'));assert.ok(cfg.crons.some(c=>c.path==='/api/ari-life-background'&&c.schedule==='*/5 * * * *'));assert.ok(cfg.rewrites.some(r=>r.source==='/api/ari-life-background'&&r.destination.includes('shared_life=1&background=1')));
 }finally{globalThis.fetch=prior;for(const [k,v] of Object.entries(saved))v===undefined?delete process.env[k]:process.env[k]=v;}
});
