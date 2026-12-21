import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,O=AriOrganogenesis,C=B.corridors;
function fixture(){
  const g=Array(441).fill(0),p=[],stiff=[],active=[],load=[],nut=[],waste=[];
  for(const [i,x,y,z,k] of [[0,-.45,0,0,6],[220,.45,0,0,6],[1,-1.05,-.75,0,6],[2,1.05,-.75,0,6],[3,-1.40,.35,0,7]]){
    g[i]=k*8+7;p[i]=[x,y,z];stiff[i]=k===6?1:0;active[i]=k===7?.6:0;load[i]=.6;nut[i]=.95;waste[i]=0;
  }
  const net=M.graph(g,p),prepared={stiff,active,load,work:.002,paths:{integrated:[3]}},flow={nut,waste},links=new Map([[O.connective.key(0,220),{i:0,j:220,key:O.connective.key(0,220),values:[.7,0,.7]}]]);
  const base={candidate:[0,.90,0],q:1,value:.9,parent:0,contacts:2},
    alt={candidate:[-.7,0,.88],q:1,value:.84,parent:0,contacts:2};
  return {g,p,net,prepared,flow,links,base,alt};
}
const choose=(f,mode,bank=[f.base,f.alt],prior=null)=>C.choose(f.g,f.p,f.net,f.prepared,f.flow,f.links,f.base,bank,.7,mode,prior);
test('real paid support contact has an open moving-frame passage; alternate birth preserves existing void at equal supply',()=>{
  const f=fixture(),before=JSON.stringify(f.p),observer=choose(f,'observe'),fixed=choose(f,'fixed');
  assert.ok(observer.trial,'the open hinge must be threatened by the ordinary viable bud');assert.deepEqual(observer.best,f.base);assert.equal(observer.trial.open,false);
  assert.deepEqual(fixed.best,f.alt);assert.ok(fixed.trial.open&&fixed.trial.redirected);
  assert.ok(fixed.trial.before>=.62&&fixed.trial.scoreLoss<=.085);
  assert.equal(JSON.stringify(f.p),before);assert.equal(fixed.trial.q,fixed.trial.baseQ);assert.equal(fixed.trial.contacts,fixed.trial.baseContacts);
  const pose=C.pose(f.g,f.p,f.net,fixed.trial.track,f.links);assert.ok(pose.open);
  assert.ok(C.distance(f.alt.candidate,pose.start,pose.end)>=pose.radius);
  const translated=f.p.map(a=>a.map((x,d)=>x+[3,-4,1][d])),net=M.graph(f.g,translated);
  const monitor=C.monitor(f.g,translated,net,f.links,fixed.trial.track);
  assert.ok(monitor.retained&&monitor.open);assert.equal(monitor.bend,0);
});
test('no weaker-supplied, too expensive, or less-connected daughter is substituted; no existing tissue is removed',()=>{
  const f=fixture();
  for(const alt of [{...f.alt,q:.8},{...f.alt,value:.7},{...f.alt,contacts:1}]){
    const result=choose(f,'fixed',[f.base,alt]);assert.equal(result.best,f.base);assert.ok(result.trial&&!result.trial.redirected);
  }
  const unpaid={...f,links:new Map()};assert.equal(choose(unpaid,'fixed').trial,null);
  const inactive={...f,prepared:{...f.prepared,work:0}};assert.equal(choose(inactive,'fixed').trial,null);
  const occluded={...f,g:f.g.slice(),p:f.p.slice()};occluded.g[4]=23;occluded.p[4]=[0,1.1,0];occluded.net=M.graph(occluded.g,occluded.p);
  assert.equal(choose(occluded,'fixed').trial,null);
});
test('paid tendon corridor permits a motor anchor as well as a support hinge',()=>{
  const f=fixture();
  // The support-muscle attachment has two separate reference neighbors.
  f.g[220]=63;f.prepared.stiff[220]=0;f.prepared.active[220]=.6;f.prepared.paths.integrated.push(220);
  f.links=new Map([[O.connective.key(0,220),{i:0,j:220,key:O.connective.key(0,220),values:[0,.7,0]}]]);
  f.net=M.graph(f.g,f.p);const result=choose(f,'fixed');
  assert.ok(result.trial?.track.type==='tendon'&&result.trial.redirected);
});
test('learning only credits real subsequent same-action return with clearance, bending and stock guards',()=>{
  const f=fixture(),t=choose(f,'fixed').trial;
  const prior=C.outcome(null,'adaptive',{growth:true,trial:t},10,2,.01,0);
  const monitor={key:t.track.key,retained:true,open:true,bend:.03,pose:{angles:t.track.angles}};
  const matched=C.outcome(prior,'adaptive',{monitor},11,2,.03,.01);assert.equal(matched.positive,1);assert.equal(matched.creditUpdates,1);
  const noBend=C.outcome(prior,'adaptive',{monitor:{...monitor,bend:0}},11,2,.03,.01);assert.equal(noBend.positive,0);
  const noMatch=C.outcome(prior,'adaptive',{monitor},11,3,.03,.01);assert.equal(noMatch.creditUpdates,0);
  const stale=C.outcome(prior,'adaptive',{monitor},12,2,.03,.01);assert.equal(stale.creditUpdates,0);
  const blocked=C.outcome(prior,'adaptive',{monitor:{...monitor,open:false}},11,2,.03,.01);assert.equal(blocked.positive,0);
});
test('normal runtime is identical to baseline; stress, dormant, thinking and low resources cannot activate experimental policy',()=>{
  const s=L.create('corridor-test',0),before=JSON.stringify(s);
  assert.equal(L.developmentPolicy(s).corridorMode,undefined);
  assert.deepEqual(L.step(s),L.step(s,{improvements:L.corridorExperimentPolicy(s,'baseline')}));
  for(const mode of ['observe','fixed','adaptive','protected','protectedAdaptive','combined']){
    const flags=L.corridorExperimentPolicy(s,mode),off={...flags,corridorMode:undefined,jointMode:undefined};
    for(const [v,opts] of [[s,{dormant:true}],[s,{thinking:true}],[L.challenge(s,'scarcity',0),{}],[L.challenge(s,'shift',0),{}],[{...s,energy:.42},{}]]){
      assert.deepEqual(L.step(v,{...opts,improvements:flags}),L.step(v,{...opts,improvements:off}));
    }
  }
  assert.equal(JSON.stringify(s),before);assert.throws(()=>L.corridorExperimentPolicy(s,'invalid'));
});
test('an unmineralized frontier can preserve a passage before joint formation only near supplied motor and support networks',()=>{
  const f=fixture();
  f.g[0]=15;f.prepared.stiff[0]=0;f.links=new Map();f.net=M.graph(f.g,f.p);
  const result=choose(f,'fixed');
  assert.ok(result.trial?.track.type==='frontier'&&result.trial.redirected&&result.trial.open);
  assert.ok(C.pose(f.g,f.p,f.net,result.trial.track,f.links).open);
  f.prepared.paths.integrated=[];assert.equal(choose(f,'fixed').trial,null);
});
test('protected redirection retains the exact parent and every differentiated neighboring role',()=>{
  const f=fixture();
  f.base={...f.base,parents:[0,220]};
  const near={...f.alt,candidate:[0,.40,.82],parents:[0,220],value:.86};
  const result=choose(f,'protected',[f.base,near]);assert.ok(result.trial?.redirected&&result.trial.open);
  const missingSupport={...near,parents:[0,3]};
  assert.equal(choose(f,'protected',[f.base,missingSupport]).best,f.base);
  assert.equal(choose(f,'protected',[f.base,{...near,parent:220}]).best,f.base);
  const distant={...f.alt,parents:[0,220]};
  assert.equal(choose(f,'protected',[f.base,distant]).best,f.base);
});
test('adaptive mode explores only feasible nonzero levels and never credits a fallback or an unchanged birth',()=>{
  const f=fixture(); // only the larger .085 tolerance can admit the alternative
  const result=choose(f,'adaptive');
  assert.equal(result.trial.level,2);assert.ok(result.trial.redirected&&result.trial.explored);
  const fallback=choose(f,'adaptive',[f.base]);
  assert.ok(fallback.trial&&!fallback.trial.redirected&&!fallback.trial.explored);assert.equal(fallback.trial.level,0);
  const prior=C.outcome(null,'adaptive',{growth:true,trial:fallback.trial},10,2,.01,0);
  assert.equal(prior.pending,null);assert.deepEqual(prior.trials,[0,0,0]);
  const result2=C.outcome(prior,'adaptive',{monitor:{key:fallback.trial.track.key,retained:true,open:false,bend:0}},11,2,.03,.01);
  assert.equal(result2.creditUpdates,0);
});
