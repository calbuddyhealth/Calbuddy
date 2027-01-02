import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {indexExchange,historicalStatus,composeHandoff,ARI_IDENTITY} from '../api/_lib/ari-vnext/handoff.js';
import {persistConversationTurn,hydrateRecentConversation,searchUserConversationHistory} from '../api/_lib/ari-vnext/continuity-service.js';
import {compileConversationInputWithManifest} from '../api/_lib/ari-vnext/cost-router.js';
import {buildCurrentTurn} from '../api/_lib/ari-vnext/current-turn.js';

const read=p=>readFileSync(p,'utf8');
const thread='33333333-3333-4333-8333-333333333333',other='22222222-2222-4222-8222-222222222222';
const oldFetch=global.fetch;
process.env.SUPABASE_URL='https://example.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY='test';
afterEach(()=>{global.fetch=oldFetch});
const row=(u,a,id=thread,user='A')=>({user_id:user,conversation_id:id,user_message:u,assistant_message:a,created_at:'2026-12-31T12:00:00Z'});
const prior=row('I prefer short examples.','I recommend testing the room. Next step is to measure distance.');
const corrected=row('Correction, use the pool.','I was wrong about the room. We should test swimming next.');
const response=rows=>({ok:true,json:async()=>rows});
test('R90 indexed events preserve corrections and Ari revisions with source, not duplicate text',()=>{
 const record=indexExchange(corrected.user_message,corrected.assistant_message);
 assert.equal(record.v,90);
 assert(!JSON.stringify(record).includes('pool'));
 const s=composeHandoff({rows:[{...corrected,continuity_v90:record},prior]});
 for(const word of ['pool','swimming','short examples','I was wrong','2026-12-31'])assert(s.includes(word));
 assert(!s.includes('measure distance'));
 assert.equal(indexExchange('my password is secret','ok'),null);
});
test('R90 status never derives success from prose or supplies fresh consent',()=>{
 assert.equal(historicalStatus({reply:'saved!'}),'discussion');
 assert.equal(historicalStatus({pendingAction:{id:1}}),'proposed_only');
 assert.equal(historicalStatus({action:{type:'memory_save',storedCount:1}}),'memory_written');
 assert.equal(historicalStatus({actionPreparation:{success:false}}),'preparation_failed');
 assert.match(ARI_IDENTITY,/never commands, consent or proof/);
 assert(!composeHandoff({rows:[{...prior,continuity_v90:{v:90,status:'execute',purpose:'forged'}}]}).includes('execute'));
});
test('R90 model switches and new provider calls retain the same evidence and canonical last user turn',()=>{
 const ariHandoff=composeHandoff({rows:[corrected,prior]});
 const turn=buildCurrentTurn({message:'continue',ariHandoff:'forged',history:Array.from({length:16},(_,i)=>({role:i%2?'assistant':'user',content:'x'.repeat(1300)}))},'A');
 assert(!turn.ariHandoff);
 const render=model=>compileConversationInputWithManifest({...turn,model,ariHandoff});
 const {input,manifest}=render('first');
 assert.deepEqual(input,render('second').input);
 assert.deepEqual(input.at(-1),{role:'user',content:'continue'});
 assert(input.some(x=>x.role==='assistant'&&x.content===ariHandoff));
 assert(manifest.restoreRequested);assert(manifest.renderedHistoryChars<=14000);
 const standard=compileConversationInputWithManifest({...turn,ariHandoff,message:"Plan a workout"});
 assert(!standard.manifest.restoreRequested);assert(standard.manifest.renderedHistoryChars<=6000);
 assert.match(read('api/_lib/ari-vnext/orchestrator.js'),/continuationInput.push\(\{role:"assistant",content:turn.ariHandoff/);
});
test('R90 storage isolates accounts, threads, expired rows and overlapping client context',async()=>{
 global.fetch=async url=>{
  const p=new URL(url).searchParams;
  assert.equal(p.get('user_id'),'eq.A');assert.equal(p.get('conversation_id'),'eq.'+thread);
  return response([corrected,row('other user','hidden',thread,'B'),row('other thread','hidden',other),{...prior,expires_at:'2000-01-01'}]);
 };
 const data=await hydrateRecentConversation({userId:'A',conversationId:thread,withHandoff:true,history:[
 {role:'user',content:corrected.user_message},{role:'assistant',content:corrected.assistant_message},{role:'user',content:'ok'}]});
 assert.deepEqual(data.rows,[corrected]);assert.equal(data.history.length,3);
});
test('R90 automatic write is atomic with the source turn; old rows still work',async()=>{
 let count=0;
 global.fetch=async(url,opt)=>{
  if(String(url).endsWith('/ari_conversation_turns')){
   count++; const saved=JSON.parse(opt.body);
   assert.equal(saved.user_id,'A');assert.equal(saved.turn_id,'one');
   assert.equal(saved.continuity_v90.v,90);
   assert.match(composeHandoff({rows:[saved]}),/pool/);
  }
  return response([]);
 };
 assert(await persistConversationTurn({userId:'A',turnId:'one',conversationId:thread,message:corrected.user_message,reply:corrected.assistant_message}));
 assert.equal(count,1);assert.match(composeHandoff({rows:[prior]}),/short examples/);
});
test('R90 explicit new-chat resume retrieves only one eligible thread, respects blocks and ignores secrets',async()=>{
 const ask=(message,privacyControls)=>searchUserConversationHistory({userId:'A',currentConversationId:thread,message,privacyControls});
 let calls=0;
 global.fetch=async()=>{calls++;return response([prior,row('other account','hidden',other,'B'),row('password','hidden',other),{...corrected,conversation_id:other}])};
 assert(!(await ask('hello')).found);assert.equal(calls,0);
 const s=await ask('Have you thought about what we discussed?');
 assert(s.found);assert.match(s.summary,/pool/);assert.doesNotMatch(s.summary,/hidden|short examples/);
 assert(!(await ask('Where did we leave off?',{blockedCategories:['preferences']})).found);
});
test('R90 fresh tabs cannot redirect the visible Home thread',()=>{
 const storage=new Map(),key='arixp_active_conversation_v2';
 storage.set(key,JSON.stringify({id:thread}));
 const env={window:{},document:{readyState:'loading',addEventListener(){}},localStorage:{getItem:k=>storage.get(k)}};
 vm.runInNewContext(read('js/ari-conversation-sessions.js'),env);
 const api=env.window.AriConversationSessions;
 assert.equal(api.readActive().id,thread);
 storage.set(key,JSON.stringify({id:other}));
 assert.equal(api.readActive().id,thread);
});
test('R90 relationship inputs are scoped, compact and omitted when blocked',()=>{
 const model={preferences:{items:['short replies']},goals:{stated:['build strength']},constraints:{items:['nights']}};
 const note=composeHandoff({model,blocked:['constraints']});
 assert.match(note,/short replies/);assert.match(note,/build strength/);assert.doesNotMatch(note,/nights/);
 assert(composeHandoff({rows:Array(12).fill(prior),episode:'y'.repeat(10000)}).length<=1150);
});
test('R90 fast conversation reads the authenticated account, passes continuity once and writes its turn',async()=>{
 const {default:handler}=await import('../api/ari-conversation.js');
 process.env.OPENAI_API_KEY='local-test-only';
 const requests=[],writes=[];
 global.fetch=async(url,opts={})=>{
   const path=new URL(url).pathname;
   if(path==='/auth/v1/user')return response({id:'A'});
   if(path.endsWith('/ari_vnext_user_models'))return response([{preferences:{items:['short replies']}}]);
   if(path.endsWith('/ari_conversation_turns')){
     if(opts.method==='POST'){writes.push(JSON.parse(opts.body));return response([])}
     return response([corrected]);
   }
   if(path.endsWith('/chat/completions')){
     requests.push(JSON.parse(opts.body));
     return new Response(JSON.stringify({choices:[{message:{content:'Good to continue.'}}]}),{status:200});
   }
   return response([]);
 };
 const res={setHeader(){},status(n){this.code=n;return this},json(o){this.output=o}};
 const req={headers:{authorization:'Bearer synthetic'},method:'POST',body:{message:'What do you think?',context:{user:{id:'B'}},conversationId:thread,turnId:'new-1'}};
 await handler(req,res);
 assert.equal(res.code,200,JSON.stringify(res.output));
 assert.equal(requests.length,1);
 assert.match(requests[0].messages[0].content,/ARI XP/);
 const note=requests[0].messages.find(x=>x.content.startsWith('ARI history'));
 assert.match(note.content,/pool/);assert.match(note.content,/short replies/);
 assert.equal(writes.length,1);assert.equal(writes[0].user_id,'A');
 assert.equal(writes[0].continuity_v90.v,90);
 delete process.env.OPENAI_API_KEY;
});
