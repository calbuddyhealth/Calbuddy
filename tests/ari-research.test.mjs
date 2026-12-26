import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {simulate} from '../scripts/ari-sns.mjs';
for(const name of ['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime','crawl','anatomy','research-seeds','elite','research'])await import('../js/ari-'+name+'.js');
const T=AriResearch;
test('three segment oscillator propagates and reproduces the distributed pulse',()=>{
 const run=simulate();
 assert.equal(run.length,5000);
 assert.ok(run.flat().every(v=>v>=0&&v<=1));
 const starts=[0,1,2].map(i=>run.findIndex((v,t)=>t>0&&v[i]>.5&&run[t-1][i]<=.5));
 assert.deepEqual(starts,[1926,209,1051]);
 execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/ari-r51-seeds.mjs',import.meta.url)),'--check']);
});
test('actuator density is derived from the occupied Speed Bot columns',()=>{
 assert.deepEqual(T.density,[.5,2/3,1,2/3,.5]);
 assert.equal(AriResearchSeeds.grid.filter(x=>x===3).length,10);
});
test('all strategies preserve endpoint geometry, activation budgets and zero-grip control',()=>{
 for(const genes of [...Object.values(T.seeds),AriElite.genes])for(const width of [3.7,4.6,5.5]){
  const drive=Array.from({length:10},(_,i)=>i*.04),grip=drive.map(()=>0);
  const w=T.wave({drive,width},genes);
  const a=AriCrawl.stroke(drive,grip,width),b=AriCrawl.stroke(drive,grip,width,false,null,w);
  for(const j of [0,48])assert.deepEqual(a[j].local,b[j].local);
  assert.ok(Math.abs(b.at(-1).offset)<1e-10);
  for(let i=0;i<10;i++){
    const total=frames=>frames.reduce((v,f)=>v+f.strain[i],0);
    assert.ok(total(b)<=total(a)+1e-10);
    assert.ok(b.every(f=>f.strain[i]>=0&&f.strain[i]<=drive[i]));
  }
 }
});
test('uniform adapter is equivalent to the original pulse, oscillator really alters the stride',()=>{
 const drive=Array(10).fill(.3),grip=Array(10).fill(.4),width=4.6;
 const offset=w=>AriCrawl.stroke(drive,grip,width,false,null,w).at(-1).offset;
 assert.ok(Math.abs(offset(T.wave({drive,width},[0,0,1]))-offset())<1e-10);
 assert.ok(Math.abs(offset(T.wave({drive,width},AriElite.genes))-offset())>.001);
});
test('inactive founder and suppressed muscles cannot be bypassed by a transferred gait',()=>{
 const s=AriLifeRuntime.create('R51',0),saved=structuredClone(s);
 for(const name of ['elite','sns','hybrid','speed','guarded']){
   const ctrl=T.create(name);
   assert.equal(ctrl.step(s).sample.d,0);
   assert.equal(T.create(name).step(AriLifeRuntime.isolate(s,7,1)).sample.d,0);
 }
 assert.deepEqual(saved,s);
 assert.throws(()=>T.create('unknown'));
});
const read=name=>fs.readFileSync(new URL('../js/'+name.split('?')[0],import.meta.url),'utf8');
test('worker runs only 24 aggregate cell steps and leaves source untouched',()=>{
 const rows=[],ctx=vm.createContext({structuredClone,self:{postMessage:v=>rows.push(v)},importScripts(...files){
   for(const f of files)vm.runInContext(read(f),ctx);
 }});
 vm.runInContext(read('ari-research-worker.js'),ctx);
 const s=AriLifeRuntime.create('worker',0),original=structuredClone(s);
 for(let i=0;i<9;i++)ctx.self.onmessage({data:{state:s,strategy:'elite'}});
 assert.equal(rows.length,6);assert.deepEqual(s,original);
 for(const r of rows){assert.equal(r.rows.length,4);assert.deepEqual(r.rows[0].summary,r.rows[3].summary);}
});
test('hiding the panel discards active comparisons and rejects late worker messages',()=>{
 let current;
 const nodes={},document={getElementById(id){return nodes[id]??={selectedOptions:[{textContent:'Worm'}],addEventListener(k,f){this[k]=f;},getContext:()=>({clearRect(){}}),tBodies:[{replaceChildren(){}}]};},addEventListener(){}};
 class Worker{constructor(){current=this;}postMessage(){}terminate(){this.closed=true;}}
 const ctx=vm.createContext({document,Worker,cancelAnimationFrame(){}});
 vm.runInContext(read('ari-research-view.js'),ctx);
 const v=ctx.AriResearchView.mount(()=>({}));v.ready();nodes.researchRun.onclick();
 nodes.researchPanel.toggle({target:{open:false}});assert.ok(current.closed);
 v.reset();current.onmessage({data:null});assert.equal(nodes.researchRun.disabled,true);
});
