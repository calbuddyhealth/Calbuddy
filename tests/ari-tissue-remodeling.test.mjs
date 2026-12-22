import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
const M=AriMechanogenesis,O=AriOrganogenesis,B=AriMorphogenesis,L=AriLifeRuntime,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const phys={need:.7,energy:.9,reserve:.22,fatigue:.03};
function fixture(seed=4,count=100){
  const g=Array(441).fill(0),p=[],ids=[220,...Array.from({length:441},(_,i)=>i).filter(i=>i!==220)].slice(0,count),width=count===100?10:15;
  ids.forEach((id,k)=>{
    const x=k%width-4,y=Math.floor(k/width)-4,role=id===220?1:[6,6,6,6,6,7,4,3,5,2][Math.floor(AriLife.noise(seed,k,8)*10)];
    g[id]=role*8+7;p[id]=[M.quant(x*.79+.17*(AriLife.noise(seed,k,9)-.5)),M.quant(y*.79+.17*(AriLife.noise(seed,k,10)-.5)),0];
  });
  const o=O.read(g),ct=O.connective.read(g);
  for(const i of ids){o.nut[i]=.95;o.stiff[i]=g[i]>>3===6?1:0;o.exc[i]=.9;for(let h=0;h<3;h++){ct.level[h][i]=7;ct.density[h][i]=5;}}
  const net=M.graph(g,p),prepared=O.prepare(g,p,net,o,.9,2,1,[.6,.6,.6,.6],0),links=O.connective.links(g,p,net,o,ct,prepared).links;
  const body=B.hydrate({...B.seed(),births:ids.length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,[]),org:O.pack(g,o),material:12,connective:O.connective.pack(g,ct)});
  const s=L.create('remodel-test',0);
  return {g,p,o,ct,net,prepared,links,state:{...s,energy:.9,live:{...s.live,body,reserve:.22,fatigue:.03}}};
}
const run=(f,mode,prior=null,override=phys)=>M.passiveRemodel(f.g,f.p,f.net,f.o,f.prepared,override,f.links,prior,mode,1);
test('guarded local positive control physically rearranges a compressed same-body pair with no topology, role, material or center change',()=>{
  const f=fixture(),before=JSON.stringify({g:f.g,p:f.p,o:f.o,ct:f.ct,prepared:f.prepared});
  const result=run(f,'guarded');
  assert.ok(result.evidence.applied&&result.evidence.trial.movement>0);
  assert.ok(result.evidence.trial.elasticGain>0&&result.evidence.trial.pressureGain>0);
  assert.equal(JSON.stringify({g:f.g,p:f.p,o:f.o,ct:f.ct,prepared:f.prepared}),before);
  assert.deepEqual(result.net.adj,f.net.adj);
  const changed=f.net.ids.filter(i=>M.dist(f.p[i],result.p[i])>0);
  assert.equal(changed.length,2);
  assert.ok(changed.every(i=>M.dist(f.p[i],result.p[i])<=Math.SQRT2/64+1e-12));
  for(let d=0;d<3;d++)assert.equal(f.net.ids.reduce((s,i)=>s+f.p[i][d],0),f.net.ids.reduce((s,i)=>s+result.p[i][d],0));
  assert.ok(result.evidence.trial.costDelta<=.000005);
  const gain=f.net.ids.reduce((s,i)=>s+f.net.shapes[i].strain-result.net.shapes[i].strain,0);
  const pressure=f.net.ids.reduce((s,i)=>s+f.net.pressure[i]-result.net.pressure[i],0);
  assert.ok(Math.abs(gain-result.evidence.trial.strainGain)<1e-8);
  assert.ok(Math.abs(pressure-result.evidence.trial.pressureGain)<1e-8);
  const raw=.001*result.movement-.002*Math.min(1,(phys.energy-.18)/.5)*gain/f.net.ids.length;
  assert.ok(Math.abs(raw-result.evidence.trial.costDelta)<1e-9);
  for(const role of [2,3,4,5,7])assert.ok(f.net.ids.filter(i=>f.g[i]>>3===role).reduce((sum,i)=>sum+result.net.exposure[i]-f.net.exposure[i],0)>=-1e-10);
});
test('strict expense and observation arms cannot spend extra raw mechanical cost, low resources cannot remodel',()=>{
  const f=fixture(),strict=run(f,'strict'),observer=run(f,'observe');
  assert.equal(strict.evidence.applied,false);assert.ok(strict.evidence.expense>0);assert.equal(strict.p,f.p);
  assert.equal(observer.evidence.applied,false);assert.equal(observer.p,f.p);assert.equal(observer.net,f.net);
  for(const p of [{...phys,need:0},{...phys,energy:.4},{...phys,reserve:.01},{...phys,fatigue:.8}]){
    const x=run(f,'guarded',null,p);assert.equal(x.evidence.applied,false);assert.equal(x.evidence.proposals,0);
  }
});
test('a fully matched step must not accept greater actual expense or lower stock, and exact variant rejects other biological or cognitive changes',()=>{
  const s=fixture().state,copy=()=>structuredClone(s);
  assert.equal(L.remodelGate(s,s),'pass');assert.equal(L.remodelGate(s,s,true),'pass');
  let c=copy();c.live.lastCost+=.0001;assert.equal(L.remodelGate(c,s),'expense');
  c=copy();c.energy-=.001;assert.equal(L.remodelGate(c,s),'function');
  c=copy();c.live.reserve-=.001;assert.equal(L.remodelGate(c,s),'function');
  c=copy();c.live.weights[0]+=.0001;assert.equal(L.remodelGate(c,s,true),'function');
  c=copy();c.live.body.mech.e=c.live.body.mech.e.slice(0,-1)+(c.live.body.mech.e.endsWith('A')?'B':'A');assert.equal(L.remodelGate(c,s,true),'function');
});
test('observer preserves canonical trajectory, explicit research is deterministic and leaves the original state unchanged',()=>{
  const s=fixture(4,225).state,before=JSON.stringify(s);
  assert.equal(L.developmentPolicy(s).remodelMode,undefined);
  const ordinary=L.step(s),base=L.step(s,{improvements:L.remodelExperimentPolicy(s,'baseline')});
  assert.deepEqual(ordinary,base);
  const observed=L.step(s,{improvements:L.remodelExperimentPolicy(s,'observe')});
  const {remodelLab,...live}=observed.live;assert.deepEqual({...observed,live},ordinary);
  for(const mode of ['strict','fixed','adaptive','guarded','isofunctional']){
    const opts={improvements:L.remodelExperimentPolicy(s,mode)},x=L.step(s,opts),y=L.step(s,opts);
    assert.deepEqual(x,y);assert.equal(M.connected(B.geometry(x.live.body).net).size,B.inspect(x.live.body).n);
    assert.equal(L.autonomousStatus(x).cloudRequests,L.autonomousStatus(s).cloudRequests);
    if(x.live.remodelLab?.budgetAccepted)assert.ok(x.live.lastCost<=ordinary.live.lastCost);
  }
  assert.equal(JSON.stringify(s),before);assert.throws(()=>L.remodelExperimentPolicy(s,'invalid'));
});
test('dormant, thinking, scarcity, shift, low stock and fatigue suspend remodeling',()=>{
  const s=fixture(4,225).state,flags=L.remodelExperimentPolicy(s,'guarded'),off={...flags,remodelMode:undefined};
  for(const [v,opts] of [[s,{dormant:true}],[s,{thinking:true}],[L.challenge(s,'scarcity',s.updatedAt),{}],[L.challenge(s,'shift',s.updatedAt),{}],[{...s,energy:.4},{}],[{...s,live:{...s.live,reserve:.02}},{}],[{...s,live:{...s.live,fatigue:.7}},{}]])
    assert.deepEqual(L.step(v,{...opts,improvements:flags}),L.step(v,{...opts,improvements:off}));
});
test('adaptive credit requires a retained applied trial and subsequent same-resource net return; gate rejection receives no trial credit',()=>{
  const f=fixture(),r=run(f,'guarded'),evidence={...r.evidence,gate:'pass',matchedCostDelta:0,stalled:true},prior=M.remodelOutcome(null,'guarded',evidence,1,2,.01,.01);
  assert.equal(prior.applied,1);assert.equal(prior.budgetAccepted,1);assert.ok(prior.pending);
  const monitor=M.remodelMonitor(f.g,r.net,prior.pending,2);
  const matched=M.remodelOutcome(prior,'guarded',{monitor},2,2,.03,.01);assert.equal(matched.creditUpdates,1);assert.equal(matched.positive,1);assert.equal(matched.retained,1);
  assert.equal(M.remodelOutcome(prior,'guarded',{monitor},2,3,.03,.01).creditUpdates,0);
  assert.equal(M.remodelOutcome(prior,'guarded',{monitor:{...monitor,retained:false}},2,2,.03,.01).negative,1);
  const veto=M.remodelOutcome(null,'guarded',{...evidence,applied:false,gate:'function'},1,2,.01,.01);
  assert.equal(veto.applied,0);assert.equal(veto.functionRejected,1);assert.equal(veto.pending,null);
});
