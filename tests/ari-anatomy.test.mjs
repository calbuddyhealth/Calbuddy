import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
for(const name of ['life-engine','mechanogenesis','organogenesis','morphogenesis','communication','semiogenesis','life-runtime','crawl','anatomy'])await import('../js/ari-'+name+'.js');
const M=AriMechanogenesis,B=AriMorphogenesis,O=AriOrganogenesis,A=AriAnatomy;
function fixture(){
  const g=Array(441).fill(0),p=[],e=[],pool=[];
  for(let x=-7;x<=7;x++)for(let y=-1;y<=2;y++){
    const id=220+x+21*y;
    const type=id===220?1:[6,7,4,3][y+1];
    g[id]=type*8+6;p[id]=[x,y,0];e[id]=.2;
    if(type===7)pool.push([id,.2]);
  }
  const o=O.read(g);o.h[0]=-6;
  const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const body={...B.seed(),grid:O.legacy(g).map(v=>chars[v]).join(""),mech:M.pack(g,p,e),org:O.pack(g,o)};
  return {body,pool};
}
test('paired remodeling changes real packed coordinates, survives reload and preserves contact topology and identity',()=>{
  const {body,pool}=fixture(),before=structuredClone(body);
  const candidate=A.propose(body,pool,[1,0,0]);
  assert.ok(candidate);
  assert.deepEqual(body,before);
  assert.notEqual(candidate.body.mech.p,body.mech.p);
  assert.deepEqual({...candidate.body,mech:body.mech},body);
  const old=B.geometry(body),now=B.geometry(B.hydrate(JSON.parse(JSON.stringify(candidate.body))));
  assert.deepEqual(old.net.adj,now.net.adj);assert.deepEqual(old.g,now.g);
  const changed=old.net.ids.filter(i=>M.dist(old.p[i],now.p[i]));
  assert.equal(changed.length,2);
  assert.equal(changed.reduce((v,i)=>v+now.p[i][0]-old.p[i][0],0),0);
  for(const {i,q,gain} of candidate.pair){
    assert.equal(B.kind(now.g[i]),7);assert.ok(gain>0);
    assert.deepEqual(now.p[i],q);assert.equal(M.dist(old.p[i],q),1/64);
  }
});
test('unrecruited cells, unrelated cell types and disconnected bodies cannot be used',()=>{
  const {body,pool}=fixture();
  for(const subset of [[],[[220,1]],pool.map(([i])=>[i,0])])assert.equal(A.propose(body,subset,[1,0,0]),null);
  const {g,p,e}=B.geometry(body),positions=p.slice();positions[pool[0][0]]=[25,25,0];
  assert.equal(A.propose({...body,mech:M.pack(g,positions,e)},pool,[1,0,0]),null);
});
test('resource, fatigue, challenge and isolation checks block unsafe changes',()=>{
  const live={reserve:.15,fatigue:.1,remaining:0,body:{remaining:0,isolation:0}};
  assert.ok(A.eligible({live,energy:.8}));
  assert.ok(!A.eligible({live,energy:.5}));
  for(const args of [{reserve:.01},{remaining:1},{fatigue:.6},{body:{isolation:7}}])
    assert.ok(!A.eligible({energy:.8,live:{...live,...args}}));
});
test('variable spacing conserves length and symmetric drag prevents propulsion',()=>{
  const lengths=Array.from({length:10},(_,i)=>.115+i*.01);
  const frames=AriCrawl.stroke(Array(10).fill(.22),Array(10).fill(0),4,false,lengths);
  assert.ok(Math.abs(frames[0].local.at(-1)-frames[0].local[0]-1.6)<1e-10);
  assert.ok(frames.every(f=>Math.abs(f.offset)<1e-9));
});
test('declines in motor or resource performance trigger review',()=>{
  const s=AriLifeRuntime.create('check',0),h={harvest:0,cost:0,gaps:0},a=A.summary(s,s,h);
  assert.deepEqual(A.review(a,a),[]);
  assert.deepEqual(A.review(a,{...a,muscle:-1,harvest:-1,waste:1,cost:.1}).sort(),['cost','harvest','muscle','waste']);
});
test('worker is capped at 24 total steps, preserves source state and cannot move a founder by remodeling',()=>{
  const context=vm.createContext({structuredClone,self:{postMessage:r=>rows.push(r)},importScripts(...files){
    for(const file of files)vm.runInContext(read(file),context);
  }});
  const read=name=>fs.readFileSync(new URL('../js/'+name.split('?')[0],import.meta.url),'utf8');
  const rows=[],s=AriLifeRuntime.create('worker',0),before=structuredClone(s);
  vm.runInContext(read('ari-anatomy-worker.js'),context);
  for(let i=0;i<10;i++)context.self.onmessage({data:{state:s}});
  assert.equal(rows.length,8);assert.deepEqual(s,before);
  for(const row of rows){assert.equal(row.changed,0);assert.deepEqual(row.trial,row.base);}
});
test('continuation requires a retained physical difference, added progress and no monitored regressions',()=>{
  const seed=AriLifeRuntime.create('review',0),a=A.summary(seed,seed,{cost:0,harvest:0,gaps:0});
  const fixed={...a,progress:.01},trial={...a,progress:.02};
  assert.equal(A.choose(a,fixed,trial,2),2);
  assert.equal(A.choose(a,fixed,trial,0),1);
  assert.equal(A.choose(a,fixed,{...trial,progress:.0101},2),1);
  assert.equal(A.choose(a,fixed,{...trial,cost:.01},2),1);
  assert.equal(A.choose(a,{...fixed,waste:.99},{...trial,cost:.01},2),0);
  assert.equal(A.choose(a,a,a,0),0);
});
test('closing the panel discards local copies and lock cancels stale events',()=>{
  const nodes={},document={getElementById(id){return nodes[id]??={addEventListener(k,fn){this[k]=fn;},getContext:()=>({clearRect(){}})};},addEventListener(){}};
  let current;
  class Worker{constructor(){current=this;}postMessage(){}terminate(){this.closed=true;}}
  const ui=vm.createContext({document,Worker});
  vm.runInContext(fs.readFileSync(new URL('../js/ari-anatomy-view.js',import.meta.url),'utf8'),ui);
  const view=ui.AriAnatomyView.mount(()=>({}));view.ready();
  nodes.anatomyRun.onclick();assert.equal(nodes.anatomyRun.disabled,true);
  nodes.anatomyPanel.toggle({target:{open:false}});
  assert.equal(current.closed,true);assert.equal(nodes.anatomyResume.disabled,true);
  view.reset();current.onmessage({data:null});
  assert.equal(nodes.anatomyRun.disabled,true);assert.equal(nodes.anatomyCanvas.hidden,true);
});
