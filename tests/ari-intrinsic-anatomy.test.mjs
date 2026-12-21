import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';

const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,O=AriOrganogenesis,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function fixture(seed=1){
  const g=Array(441).fill(0),p=[],ids=[220,...Array.from({length:441},(_,i)=>i).filter(i=>i!==220)].slice(0,225);
  ids.forEach((id,k)=>{
    const x=k%15-7,y=Math.floor(k/15)-7,role=id===220?1:[6,7,6,4,3,6,7,6,6,2,5][Math.floor(AriLife.noise(seed,k,8)*11)];
    g[id]=role*8+7;p[id]=[M.quant(x*.78+.08*(AriLife.noise(seed,k,9)-.5)),M.quant(y*.78+.08*(AriLife.noise(seed,k,10)-.5)),0];
  });
  const o=O.read(g);for(const i of ids){o.nut[i]=.95;o.stiff[i]=g[i]>>3===6?1:0;o.exc[i]=.9;}
  const b=B.hydrate({...B.seed(),births:ids.length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,[]),org:O.pack(g,o),material:12});
  const s=L.create('intrinsic-fixture',0);return {...s,energy:.78,live:{...s.live,body:b,reserve:.22,fatigue:.03}};
}
test('explicit experiments never enter autonomous live policy or mutate source',()=>{
  const s=fixture(),before=JSON.stringify(s);
  assert.equal(L.developmentPolicy(s).intrinsicMode,undefined);
  assert.deepEqual(L.step(s),L.step(s,{improvements:L.intrinsicExperimentPolicy(s,'baseline')}));
  for(const mode of ['pressure','motivation','anatomy','combined','softMotivation','softAnatomy','softCombined']){
    const flags=L.intrinsicExperimentPolicy(s,mode);
    assert.equal(flags.intrinsicMode,mode);
    const a=L.step(s,{improvements:flags}),b=L.step(s,{improvements:flags});
    assert.deepEqual(a,b);assert.equal(a.live.intrinsic?.cycles,1,mode);
    assert.equal(M.connected(B.geometry(a.live.body).net).size,B.inspect(a.live.body).n);
    assert.equal(L.autonomousStatus(a).cloudRequests,L.autonomousStatus(s).cloudRequests);
  }
  assert.equal(JSON.stringify(s),before);
  assert.throws(()=>L.intrinsicExperimentPolicy(s,'unsupported'));
});
test('intrinsic candidates suspend during dormancy, cognitive workload, scarcity, shift and low reserves',()=>{
  const s=fixture(),flags=L.intrinsicExperimentPolicy(s,'softCombined');
  for(const [state,opts] of [[s,{dormant:true}],[s,{thinking:true}],[L.challenge(s,'scarcity',s.updatedAt),{}],[L.challenge(s,'shift',s.updatedAt),{}],[{...s,energy:.4},{}],[{...s,live:{...s.live,reserve:.02}},{}],[{...s,live:{...s.live,fatigue:.7}},{}]]){
    const on=L.step(state,{...opts,improvements:flags}),off=L.step(state,{...opts,improvements:{...flags,intrinsicMode:undefined}});
    assert.deepEqual(on,off);
  }
});
test('same physical preparation can reduce stiffness of at most one redundant support without increasing motor work or mineral cost',()=>{
  const s=fixture(),{g,net,p,organ}=B.geometry(s.live.body);
  let changed=0;
  for(let t=1;t<=12;t++){
    const args=[g,p,net,organ,.8,2,t,[.6,.6,.6,.6],0,1,null,null,true,null,null,null];
    const plain=O.prepare(...args),candidate=O.prepare(...args,.7);
    assert.equal(candidate.work,plain.work);
    assert.ok(candidate.mineralCost<=plain.mineralCost);
    const differences=net.ids.filter(i=>candidate.stiff[i]!==plain.stiff[i]);
    assert.ok(differences.length<=1);
    for(const i of differences){
      assert.equal(g[i]>>3,6);assert.ok(candidate.stiff[i]<plain.stiff[i]);
      assert.ok(net.adj[i].filter(j=>g[j]>>3===6&&organ.stiff[j]>=5/7).length>=3);
    }
    changed+=candidate.intrinsicJointChanges||0;
  }
  assert.ok(changed>0,'positive control must permit local anatomical adaptation');
});
