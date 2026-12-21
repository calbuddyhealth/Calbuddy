import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,O=AriOrganogenesis,J=O.joints,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function fixture(seed=1){
  const g=Array(441).fill(0),p=[],ids=[220,...Array.from({length:441},(_,i)=>i).filter(i=>i!==220)].slice(0,225);
  ids.forEach((id,k)=>{
    const x=k%15-7,y=Math.floor(k/15)-7,role=id===220?1:[6,7,6,4,3,6,7,6,6,2,5][Math.floor(AriLife.noise(seed,k,8)*11)];
    g[id]=role*8+7;p[id]=[M.quant(x*.78+.08*(AriLife.noise(seed,k,9)-.5)),M.quant(y*.78+.08*(AriLife.noise(seed,k,10)-.5)),0];
  });
  const o=O.read(g),ct=O.connective.read(g);for(const i of ids){o.nut[i]=.95;o.stiff[i]=g[i]>>3===6?1:0;o.exc[i]=.9;for(let h=0;h<3;h++){ct.level[h][i]=7;ct.density[h][i]=5;}}
  const b=B.hydrate({...B.seed(),births:ids.length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,[]),org:O.pack(g,o),material:12,connective:O.connective.pack(g,ct)});
  const s=L.create('joint-fixture',0);return {...s,energy:.78,live:{...s.live,body:b,reserve:.22,fatigue:.03}};
}
test('observer keeps the exact live trajectory; explicit research is deterministic, source immutable and cloud-free',()=>{
  const s=fixture(),before=JSON.stringify(s);
  assert.equal(L.developmentPolicy(s).jointMode,undefined);
  assert.deepEqual(L.step(s),L.step(s,{improvements:L.jointExperimentPolicy(s,'baseline')}));
  const observed=L.step(s,{improvements:L.jointExperimentPolicy(s,'observe')});assert.equal(observed.live.jointLab.cycles,1);
  const {jointLab,...live}=observed.live;assert.deepEqual({...observed,live},L.step(s));
  for(const mode of ['fixed','adaptive','flex','protected','protectedAdaptive']){
    const a=L.step(s,{improvements:L.jointExperimentPolicy(s,mode)}),b=L.step(s,{improvements:L.jointExperimentPolicy(s,mode)});
    assert.deepEqual(a,b);assert.equal(a.live.jointLab.cycles,1);assert.equal(M.connected(B.geometry(a.live.body).net).size,B.inspect(a.live.body).n);
    assert.equal(L.autonomousStatus(a).cloudRequests,L.autonomousStatus(s).cloudRequests);
  }
  assert.equal(JSON.stringify(s),before);
  assert.throws(()=>L.jointExperimentPolicy(s,'invalid'));
});
test('stress gates disable all contact intervention without changing the normal policy',()=>{
  const s=fixture(),flags=L.jointExperimentPolicy(s,'flex');
  for(const [state,opts] of [[s,{dormant:true}],[s,{thinking:true}],[L.challenge(s,'scarcity',s.updatedAt),{}],[L.challenge(s,'shift',s.updatedAt),{}],[{...s,energy:.4},{}],[{...s,live:{...s.live,reserve:.02}},{}],[{...s,live:{...s.live,fatigue:.7}},{}]]){
    assert.deepEqual(L.step(state,{...opts,improvements:flags}),L.step(state,{...opts,improvements:{...flags,jointMode:undefined}}));
  }
});
test('physical contact trial uses already-paid cartilage and ligament and changes the mineral force without changing muscle work or mineral stock',()=>{
  const s=fixture(),{g,net,p,organ,e}=B.geometry(s.live.body),phys={energy:.8,reserve:.25,fatigue:.03},cues=[.6,.6,.6,.6];
  const prepared=O.prepare(g,p,net,organ,.8,2,1,cues,0),ct=O.connective.read(g,s.live.body.connective),links=O.connective.links(g,p,net,organ,ct,prepared).links;
  const original=JSON.stringify({stiff:prepared.stiff,active:prepared.active,work:prepared.work});
  const plan=J.plan(g,p,net,organ,prepared,phys,links,null,'fixed',2,1,.7);
  assert.ok(plan?.contact,'fixture must select a real hinge candidate');
  const x=plan.contact;assert.equal(g[x.i]>>3,6);assert.equal(g[x.j]>>3,6);assert.ok(links.get(x.key).values[0]>0&&links.get(x.key).values[2]>0);
  assert.ok(J.retained(g,net,x));assert.equal(J.plan(g,p,net,organ,prepared,phys,new Map(),null,'fixed',2,1,.7),null);
  const motion=M.relax(g,p,e,()=>.5,cues,.8,false,{...prepared,connectiveLinks:links,jointContact:x},true,net);
  assert.ok(motion.jointForceSamples>0&&motion.jointForceDelta>0);
  const unpaid=M.relax(g,p,e,()=>.5,cues,.8,false,{...prepared,jointContact:x},true,net);
  assert.equal(unpaid.jointForceSamples,0);
  assert.equal(JSON.stringify({stiff:prepared.stiff,active:prepared.active,work:prepared.work}),original);
  assert.equal(M.connected(M.graph(g,motion.p)).size,net.ids.length);
});
test('paired flex is discrete, conserves center and retains all contacts; actual relative angles change',()=>{
  const q=1/64,g=Array(441).fill(0),p=[];
  // Bent support chain with distinct reference arms and clear mechanical slack.
  for(const [i,x,y] of [[220,0,0],[0,.9,0],[1,-.6,.5],[2,1.5,.5]]){g[i]=55;p[i]=[M.quant(x),M.quant(y),0];}
  const net=M.graph(g,p),contact={i:0,j:220,a:2,b:1},source=JSON.stringify(p),ids=net.ids;
  const position=M.jointPairFlex(p,net,contact.i,contact.j,[0,q],[0,0]);
  assert.ok(position.accepted);assert.equal(JSON.stringify(p),source);
  for(let d=0;d<3;d++)assert.equal(ids.reduce((sum,i)=>sum+position.p[i][d],0),ids.reduce((sum,i)=>sum+p[i][d],0));
  const next=M.graph(g,position.p);for(const i of ids)for(const j of net.adj[i])assert.ok(next.adj[i].includes(j));
  const a=position.p[0],b=position.p[220];assert.notEqual(a[1]-b[1],p[0][1]-p[220][1]);
  const angle=(p,a,i,j)=>{const u=p[a].map((v,d)=>v-p[i][d]),v=p[j].map((v,d)=>v-p[i][d]);return Math.acos(Math.max(-1,Math.min(1,u.reduce((s,x,d)=>s+x*v[d],0)/(Math.hypot(...u)*Math.hypot(...v)))));};
  const evidence=J.finish(g,position.p,next,{archive:[],candidates:1,contact:{...contact,key:220,rest:.95,angleA:angle(p,2,0,220),angleB:angle(p,1,220,0),strain:.05,level:2,compliance:.35}}, {jointForceSamples:1,jointForceDelta:.01,jointFlex:position});
  assert.ok(evidence.contact.retained&&evidence.contact.bend>.002&&evidence.contact.flexAccepted);
  const staticTrial=M.jointPairFlex(p,net,0,220,[0,0],[0,q/2]);assert.equal(staticTrial.accepted,false);
  assert.ok(position.residual.every(v=>Math.abs(v)<=q/2));
});
test('delayed resource credit requires same action, genuine bend and retained contact; archive stays bounded',()=>{
  const s=fixture(),view=B.geometry(s.live.body),{g,net,p,organ}=view,prepared=O.prepare(g,p,net,organ,.8,2,1,[.6,.6,.6,.6],0),links=O.connective.links(g,p,net,organ,O.connective.read(g,s.live.body.connective),prepared).links;
  const candidate=J.plan(g,p,net,organ,prepared,{energy:.8,reserve:.22,fatigue:.03},links,null,'adaptive',2,1,.7).contact;
  const prev=J.outcome(null,'adaptive',{contact:{...candidate,retained:true,bend:.02,strainAfter:candidate.strain,forceSamples:1}},1,2,.01,.01,view);
  const noMatch=J.outcome(prev,'adaptive',null,2,3,.03,.01,view);assert.equal(noMatch.creditUpdates,0);
  const stale=J.outcome(prev,'adaptive',null,3,2,.03,.01,view);assert.equal(stale.creditUpdates,0);
  const matched=J.outcome(prev,'adaptive',null,2,2,.03,.01,view);assert.equal(matched.creditUpdates,1);assert.equal(matched.positive,1);assert.ok(matched.archive.length<=16);
  const noBend=J.outcome({...prev,pending:{...prev.pending,bend:0}},'adaptive',null,2,2,.03,.01,view);assert.equal(noBend.positive,0);
});

test('protected joint pose refuses separation and extra compression in established neighbors',()=>{
  const g=Array(441).fill(0),p=[];
  for(const [i,x,y] of [[220,0,0],[0,.9,0],[1,-.6,.5],[2,1.5,.5]]){g[i]=55;p[i]=[M.quant(x),M.quant(y),0];}
  const net=M.graph(g,p),joint={i:0,j:220,protected:true,compliance:.35};
  assert.ok(M.protectedJointPose(p,p,net,joint));
  const separated=p.slice();separated[0]=[3,0,0];assert.equal(M.protectedJointPose(p,separated,net,joint),false);
  const compressed=p.slice();compressed[0]=[.2,0,0];assert.equal(M.protectedJointPose(p,compressed,net,joint),false);
  assert.ok(M.protectedJointPose(p,separated,net,{...joint,compliance:0}));
});
