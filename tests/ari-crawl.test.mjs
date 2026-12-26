import test from 'node:test';
import assert from 'node:assert/strict';
for(const name of ['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime','crawl'])await import('../js/ari-'+name+'.js');
const {create,stroke}=AriCrawl;
const ten=x=>Array(10).fill(x);
test('shortening follows the wave, recovery restores length, reversing time reverses thrust',()=>{
  const a=stroke(ten(.35),ten(.8),4),b=stroke(ten(.35),ten(.8),4,true);
  assert.deepEqual(a[0].local,a.at(-1).local);
  assert.ok(a[14].strain[8]>a[14].strain[2]);
  assert.ok(a[34].strain[8]<a[34].strain[2]);
  assert.ok(a.at(-1).offset>.01);
  assert.ok(Math.abs(a.at(-1).offset+b.at(-1).offset)<1e-10);
  for(let i=1;i<a.length;i++){
    const f=a[i],p=a[i-1];
    const force=f.local.reduce((v,x,j)=>v+(x+f.offset-p.local[j]-p.offset)*(f.friction[j]+p.friction[j])/2,0);
    assert.ok(Math.abs(force)<1e-10);
  }
});
test('zero grip or no actuation cannot translate the center',()=>{
  for(const [d,g] of [[.4,0],[0,1]])for(const f of stroke(ten(d),ten(g),5))assert.ok(Math.abs(f.offset)<1e-10);
});
const ids=ten(0).map((_,i)=>i),p=ids.map(i=>[i/10,0,0]);
function run({work=.002,action=0,isolation=0,active=.06,x=0,trial=create(),integrated=ids}={}){
  return trial.crawl([],p,{ids},{h:[x,0,0,0,0,0,0,0,0,0,0],stiff:ten(.3)},
    {axis:[1,0,0],work,paths:{integrated},active:ten(active)},null,action,isolation);
}
test('rest, muscle suppression, absent relays, unfunded movement and blocked travel all stop the crawl',()=>{
  const result=run();
  assert.ok(result.progress>0&&result.movement[3]<=.13&&result.motorCost>=.002);
  for(const opts of [{work:0},{active:0},{action:4},{isolation:7},{integrated:[]},{x:8},{trial:create({gripScale:0})}]){
    const l=run(opts);assert.equal(l.movement[3],0);assert.equal(l.progress,0);
  }
});
test('trials learn within their copy and restart with the same first stroke',()=>{
  const trial=create(),first=run({trial});
  assert.notDeepEqual(run({trial}),first);
  assert.deepEqual(run(),first);
});
test('a new organism remains valid and the original snapshot stays unchanged',()=>{
  const s=AriLifeRuntime.create('r49',0),before=structuredClone(s);
  const {sample,next}=create().step(s);
  assert.deepEqual(s,before);
  assert.equal(sample.d,0);assert.equal(next.tick,s.tick+1);
  assert.ok(!JSON.stringify(next).includes('crawlTrial'));
});
import vm from 'node:vm';
import fs from 'node:fs';
test('worker and view run a bounded local trial and discard late messages on owner reset',()=>{
  const read=name=>fs.readFileSync(new URL('../js/'+name.split('?')[0],import.meta.url),'utf8');
  const worker=vm.createContext({structuredClone,self:{postMessage(data){queue.push(structuredClone(data));}},
    importScripts(...names){names.forEach(name=>vm.runInContext(read(name),worker));}});
  const queue=[],nodes={},frames=[];
  vm.runInContext(read('ari-crawl-worker.js'),worker);
  const canvas=new Proxy({},{get(){return ()=>canvas;}});
  const document={getElementById(id){return nodes[id]??={getContext:()=>canvas};},addEventListener(){}};
  let current;
  class Worker{
    constructor(){current=this;}
    postMessage(data){worker.self.onmessage({data:structuredClone(data)});}
    terminate(){this.closed=true;}
  }
  const ui=vm.createContext({document,Worker,matchMedia:()=>({matches:false}),performance:{now:()=>0},
    requestAnimationFrame:fn=>frames.push(fn),cancelAnimationFrame(){}});
  vm.runInContext(read('ari-crawl-view.js'),ui);
  const seed=AriLifeRuntime.create('local',0);
  const view=ui.AriCrawlView.mount(()=>seed);
  view.ready();nodes.crawlRun.onclick();
  for(let i=0;i<24;i++){
    assert.equal(queue.length,1);
    current.onmessage({data:queue.shift()});frames.shift()(1400);
  }
  assert.equal(current.closed,true);assert.equal(queue.length,0);
  assert.match(nodes.crawlStatus.textContent,/24\/24.*Complete/);
  assert.equal(nodes.crawlRun.disabled,false);
  view.reset();current.onmessage({data:null});
  assert.equal(nodes.crawlCanvas.hidden,true);assert.equal(nodes.crawlRun.disabled,true);
});
