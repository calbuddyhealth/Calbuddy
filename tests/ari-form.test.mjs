import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../js/ari-'+name+'.js',import.meta.url),'utf8');
test('clock shows actual normal throughput instead of the previous boost',async()=>{
 let now=10000,poll,rev=0;
 const noop=()=>{},root={AriLifeRuntime:{STEP_MS:4000},Date:{now:()=>now},document:{addEventListener:noop,removeEventListener:noop},addEventListener:noop,removeEventListener:noop,setInterval:f=>{poll=f;return 1},clearInterval:noop,
 localStorage:{getItem:()=>JSON.stringify([{cycles:200,elapsedMs:5000}])},
 calbuddySupabase:{auth:{getSession:()=>({data:{session:{access_token:'fixture'}}})}},
 fetch:async()=>({ok:true,json:async()=>({success:true,revision:++rev,state:{live:{body:{},activeCycles:100+rev}}})})};
 vm.runInNewContext(read('shared-life-session'),root);
 const session=root.AriSharedLifeSession.open('fixture',noop,{owner:true});
 await new Promise(r=>setImmediate(r));
 assert.equal(session.clockStats().cycles,0);
 now+=4000;await poll();
 assert.equal(session.clockStats().cyclesPerSecond,.25);
 assert.equal(session.clockReport().recentRuns.length,1);
 session.close();
});
test('the organism animates without writing to shared state',()=>{
 let draw,frames=0;
 const root={document:{},requestAnimationFrame:f=>{draw=f},cancelAnimationFrame:()=>{}};
 vm.runInNewContext(read('form'),root);
 const brush=new Proxy({},{get:(o,k)=>k==='ellipse'?()=>frames++:()=>({addColorStop:()=>{}})});
 const state={tick:1,live:{body:{org:{h:[1,2]}},lastChoice:0,fatigue:.1}};
 const before=JSON.stringify(state);
 const dispose=root.AriForm.mount({getContext:()=>brush,clientWidth:360,clientHeight:260},()=>state);
 draw(300);draw(400);dispose();assert.ok(frames>100);assert.equal(JSON.stringify(state),before);
});
