import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,CT=O.connective,D=O.differentiation,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const phys={energy:.9,reserve:.25,fatigue:.03},cues=[.5,.5,.5,.5];
function fixture(){
  const g=Array(441).fill(0),p=[],active=[],load=[];
  for(const [i,role,x,y] of [[220,1,-.8,0],[0,6,0,0],[1,6,.95,0],[2,7,0,.72],[3,5,.9,.72],[4,6,-.4,-.6],[5,6,.55,-.65],[6,6,1.3,-.7]]){g[i]=role*8+7;p[i]=[x,y,0];active[i]=role===7?.95:0;load[i]=.3;}
  const net=M.graph(g,p),o=O.read(g),ct=CT.read(g);
  for(const i of net.ids){o.nut[i]=.95;o.waste[i]=.01;o.stiff[i]=g[i]>>3===6?1:0;for(let h=0;h<3;h++){ct.level[h][i]=6;ct.density[h][i]=2;}}
  ct.density[0][0]=6;ct.density[1][0]=1;ct.density[1][2]=3;
  const prepared={active,load,work:1,paths:{integrated:[2]},stiff:o.stiff,axis:[1,0,0],gripPhase:0};
  const links=CT.links(g,p,net,o,ct,prepared).links;
  return {g,p,net,o,ct,prepared,links};
}
function renewal(f,mode='renewal',paid=true,override=phys){
  const state=structuredClone(f.ct),work=[];work[0]=.0024;
  const q={enabled:true,state,work,matter:.004,cost:.0001,links:f.links,measureLinks:f.links,depositedUnits:new Set(paid?[0]:[])};
  const e=D.plan(f.g,f.p,f.net,f.o,f.prepared,override,q,null,mode,1,.8);
  return {q,e};
}
test('paid, local mechanobiological differentiation changes real material and link coefficient without extra mass, paid work or loss of an existing link',()=>{
  const f=fixture(),raw=JSON.stringify(f.ct),{q,e}=renewal(f);
  assert.ok(e.applied,JSON.stringify(e));
  assert.equal(e.trial.h,1); // active muscle demands tendon, not a scripted position
  assert.equal(e.trial.fresh,1);assert.equal(e.trial.recycled,0);assert.equal(e.trial.fee,0);
  assert.equal(q.matter,.004);assert.equal(q.cost,.0001);assert.equal(q.work[0],.0024);assert.equal(JSON.stringify(f.ct),raw);
  for(const i of f.net.ids)assert.equal(q.state.density.reduce((sum,a)=>sum+a[i],0),f.ct.density.reduce((sum,a)=>sum+a[i],0));
  for(const [key,link] of f.links)for(let h=0;h<3;h++)assert.ok(q.links.get(key).values[h]>=link.values[h]);
  assert.ok(q.links.get(e.trial.key).values[1]>f.links.get(e.trial.key).values[1]);
  assert.ok(D.retained(f.g,f.net,q.state,e.trial));
  const decoded=CT.read(f.g,CT.pack(f.g,q.state));assert.deepEqual(decoded.density,q.state.density);
});
test('only paid units qualify for no-fee renewal; conversion charges actual normal-unit work and energy, observer and low resources never mutate material',()=>{
  const f=fixture();
  assert.equal(renewal(f,'renewal',false).e.applied,false);
  const {q,e}=renewal(f,'recycle',false);assert.ok(e.applied,JSON.stringify(e));assert.equal(e.trial.fee,.0001);assert.equal(q.work[0],.0048);assert.equal(e.trial.recycled,1);
  for(const [mode,p] of [['observe',phys],['recycle',{...phys,energy:.4}],['recycle',{...phys,reserve:.02}],['recycle',{...phys,fatigue:.8}]]){
    const x=renewal(f,mode,true,p);assert.equal(x.e.applied,false);assert.deepEqual(x.q.state,f.ct);
  }
});
test('passive mechanobiological profile changes the original solver force on an existing mixed link, not motor activity or material',()=>{
  const f=fixture(),org={...f.prepared,connectiveLinks:f.links},base=f.links.get(CT.key(0,1));
  assert.ok(base.values[0]>0&&base.values[2]>0);
  const profile={i:0,j:1,roles:[6,6],h:0,harden:true,delta:.16*Math.min(1.6*base.values[0],1.8*base.values[2]),rest:base.rest};
  const raw=JSON.stringify(f.ct),noise=()=>.5;
  const plain=M.relax(f.g,f.p,[],noise,cues,.9,false,org,true,f.net);
  const on=M.relax(f.g,f.p,[],noise,cues,.9,false,{...org,differentiationProfile:profile},true,f.net);
  assert.ok(on.differentiationSamples>0&&on.differentiationForceDelta>0);
  assert.equal(JSON.stringify(f.ct),raw);assert.deepEqual(on.e,plain.e);assert.equal(M.connected(M.graph(f.g,on.p,false)).size,f.net.ids.length);
  // The solver reports force response even if integration quantizes away
  // the pose difference; the runtime gate requires actual load relief.
  assert.equal(plain.differentiationSamples,undefined);
});
function stateFixture(){
  const g=Array(441).fill(0),p=[],o=O.read(g),ids=[220,...Array.from({length:441},(_,i)=>i).filter(i=>i!==220)].slice(0,225);
  ids.forEach((i,k)=>{g[i]=i===220?15:[55,55,55,63,39,31,47,23][Math.floor(AriLife.noise(4,k,8)*8)];p[i]=[M.quant((k%15-7)*.8),M.quant((Math.floor(k/15)-7)*.8),0];});
  const org=O.read(g),ct=CT.read(g);
  for(const i of ids){org.nut[i]=.95;org.stiff[i]=g[i]>>3===6?1:0;org.exc[i]=.9;for(let h=0;h<3;h++){ct.level[h][i]=7;ct.density[h][i]=5;}}
  const b=B.hydrate({...B.seed(),births:ids.length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,[]),org:O.pack(g,org),material:12,connective:CT.pack(g,ct)});
  const s=L.create('mechanodiff-test',0);return {...s,energy:.9,live:{...s.live,body:b,reserve:.25,fatigue:.03}};
}
test('live default and observer trajectory remain canonical; research clones are deterministic, contained, cloud-free and stress-gated',()=>{
  const s=stateFixture(),before=JSON.stringify(s),ordinary=L.step(s),baseline=L.step(s,{improvements:L.differentiationExperimentPolicy(s,'baseline')});
  assert.equal(L.developmentPolicy(s).differentiationMode,undefined);assert.deepEqual(ordinary,baseline);
  const observed=L.step(s,{improvements:L.differentiationExperimentPolicy(s,'observe')});
  const {differentiationLab,...live}=observed.live;assert.deepEqual({...observed,live},ordinary);
  for(const mode of ['renewal','adaptive','recycle','isofunctional','horizon','profile','profileAdaptive','profileExact']){
    const options={improvements:L.differentiationExperimentPolicy(s,mode)},x=L.step(s,options);assert.deepEqual(x,L.step(s,options));
    assert.equal(M.connected(B.geometry(x.live.body).net).size,B.inspect(x.live.body).n);
    assert.equal(L.autonomousStatus(x).cloudRequests,L.autonomousStatus(s).cloudRequests);
    assert.ok((x.live.differentiationLab?.matchedCostDelta||0)<=0);
  }
  assert.equal(JSON.stringify(s),before);
  for(const [v,opt] of [[s,{dormant:true}],[s,{thinking:true}],[L.challenge(s,'scarcity',s.updatedAt),{}],[L.challenge(s,'shift',s.updatedAt),{}],[{...s,energy:.4},{}],[{...s,live:{...s.live,reserve:.02}},{}]]){
    const x=L.step(v,{...opt,improvements:L.differentiationExperimentPolicy(v,'profileAdaptive')});assert.equal(x.live.differentiationLab,undefined);
  }
});
test('runtime guard rejects cost increases, no-effect profile and lack of actual material improvement',()=>{
  const s=stateFixture(),trial={i:0,j:1,key:CT.key(0,1),h:1,roles:[6,6],after:6},profile={...trial,retained:true,forceSamples:5,rest:1};
  assert.equal(L.differentiationGate(s,s,trial),'material');
  assert.equal(L.differentiationProfileGate(s,s,profile).gate,'material');
  const copy=structuredClone(s);copy.live.lastCost+=.0001;
  assert.equal(L.differentiationGate(copy,s,trial),'expense');
  assert.equal(L.differentiationProfileGate(copy,s,profile).gate,'expense');
  assert.equal(L.differentiationHorizon(s,s,trial,{improvements:L.differentiationExperimentPolicy(s,'baseline')},1).gate,'horizon');
});
test('adaptive credit follows committed material, retained real contacts and subsequent measured net return only',()=>{
  const f=fixture(),{q,e}=renewal(f),view={g:f.g,net:f.net,raw:CT.pack(f.g,q.state)};
  const one=D.outcome(null,'adaptive',e,1,2,.05,0,view);
  assert.equal(one.applied,1);assert.equal(one.updates,0);
  const two=D.outcome(one,'adaptive',{applied:false},2,2,.07,0,view);
  assert.equal(two.updates,1);assert.equal(two.positive,1);
  const bad=D.outcome(null,'adaptive',{...e,applied:false,gate:'expense'},1,2,.05,0,view);
  assert.equal(bad.applied,0);assert.equal(bad.pending,null);assert.equal(bad.costRejected,1);
  const mismatch=D.outcome(one,'adaptive',{applied:false},2,3,.07,0,view);
  assert.equal(mismatch.updates,0);
});
