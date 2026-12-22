import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,D=O.developmentalMemory,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const rows=[{i:0,j:1,key:1,roles:[6,6],option:0,load:.12,tension:1.6,compression:1.8},{i:2,j:3,key:2051,roles:[6,6],option:0,load:.12,tension:1.6,compression:1.8},{i:4,j:5,key:4101,roles:[6,6],option:0,load:.12,tension:1.6,compression:1.8},{i:6,j:7,key:6151,roles:[6,6],option:1,load:.12,tension:1.6,compression:1.8}];
const net={ids:Array.from({length:225},(_,i)=>i),adj:Array.from({length:225},()=>[10,11,12,13,14,15])};
const stable={energy:.9,reserve:.25,habitat:{pressure:.1}};
const context=(p=stable,action=2,env='stable',n=net)=>D.context([],n,p,.63,action,env);
const choose=(choices,start,mode,t,raw,ctx=context())=>D.choose(choices,start,'profile',{mode,tick:t,raw,context:ctx},net);
const state=L.create('developmental-memory-test',0);
const meta=(row)=>({signature:D.signature('profile',row,context(),net)});
const episode=(raw,mode,t,row,gate='material',reason='noLoad')=>D.outcome(raw,mode,t,meta(row),{gate,reason},state);

test('recording is noninterfering and only a genuinely evaluated candidate becomes an episode',()=>{
  const raw=episode(null,'profileRecord',1,rows[0]);
  const before=JSON.stringify(raw),x=choose(rows,0,'profileRecord',2,raw);
  assert.equal(x.row,rows[0]);assert.equal(x.meta.considered,0);
  const unchanged=D.outcome(raw,'profileRecord',2,x.meta,null,state);
  assert.equal(unchanged.entries.length,1);assert.equal(unchanged.recorded,1);
  assert.equal(JSON.stringify(raw),before);
  assert.equal(raw.entries[0][3],'noLoad');
});
test('exact recall defers a repeated same-context failure, but changed needs, habitat, action, expiry and periodic re-probing allow reconsideration',()=>{
  const raw=episode(null,'profileRecall',10,rows[0]);
  const x=choose(rows,0,'profileRecall',12,raw);
  assert.equal(x.row,null);assert.equal(x.meta.suppressed,1);assert.equal(x.meta.exactHits,1);
  assert.equal(choose(rows,0,'profileRecall',14,raw).meta.revisited,1);
  for(const ctx of [context({...stable,energy:.62}),context({...stable,habitat:{pressure:.65}}),context(stable,3),context(stable,2,'shift')]){
    assert.equal(choose(rows,0,'profileRecall',12,raw,ctx).row,rows[0]);
  }
  assert.equal(choose(rows,0,'profileRecall',30,raw).row,rows[0]);
  assert.equal(D.read(raw,'profileRecall',75).entries.length,0);
});
test('cross-contact recall needs distinct same-context no-load evidence; functional and budget failures remain local',()=>{
  let raw=episode(null,'profileRecall',10,rows[0]);
  raw=episode(raw,'profileRecall',11,rows[0]); // two repeats, only one unique contact
  assert.equal(choose(rows,2,'profileRecall',12,raw).row,rows[2]);
  raw=episode(raw,'profileRecall',11,rows[1]);
  const x=choose(rows,2,'profileRecall',12,raw);
  assert.equal(x.row,null);assert.equal(x.meta.groupHits,1);
  // Non-no-load failures cannot transfer across different contacts.
  let unsafe=D.outcome(null,'profileRecall',10,meta(rows[0]),{gate:'expense'},state);
  unsafe=D.outcome(unsafe,'profileRecall',11,meta(rows[1]),{gate:'function'},state);
  assert.equal(choose(rows,2,'profileRecall',12,unsafe).row,rows[2]);
  // Separate exploration arm can test a genuinely different response
  // instead of the deferred one, but no safety decision is inferred.
  const explore=choose(rows,2,'profileExplore',12,{...raw,mode:'profileExplore'});
  assert.equal(explore.row,rows[3]);assert.equal(explore.meta.alternative,1);
});
test('memory is bounded, deterministic, serializable, expires stale evidence and adds no feedback during stress',()=>{
  let raw=null;
  for(let t=1;t<=100;t++)raw=episode(raw,'profileRecall',t,rows[t%4]);
  assert.equal(raw.entries.length,D.capacity);
  assert.ok(Buffer.byteLength(JSON.stringify(raw))<6000);
  assert.deepEqual(D.read(JSON.parse(JSON.stringify(raw)),'profileRecall',100).entries,raw.entries);
  assert.equal(D.read(raw,'profileRecall',165).entries.length,0);
  const x=D.outcome(raw,'profileRecall',101,null,null,state,{eligible:false,env:'scarcity'});
  assert.equal(x.recorded,raw.recorded);assert.equal(x.cycles,raw.cycles);assert.equal(x.confirmed,0);
});
test('provisional matched evidence only becomes confirmed when all eight later actual checkpoints recur; divergence never counts as success',()=>{
  // Synthetic state-machine positive control: use a real ordinary trajectory
  // to create eight checkpoints, then exercise a supplied pass event. This
  // explicitly tests the memory bookkeeping, not a successful anatomy trial.
  const start=L.step(state),trace=[],actual=[];
  let s=start;
  for(let i=0;i<8;i++){s=L.step(s);trace.push(D.checkpoint(s,s));actual.push(s);}
  const sig=D.signature('profile',rows[0],context(),net),result={gate:'pass',horizonCycles:8,trace};
  let raw=D.outcome(null,'materialRecall',start.tick,{signature:sig},result,start);
  assert.equal(raw.provisional,1);assert.equal(raw.confirmed,0);assert.equal(raw.pending.trace.length,8);
  const saved=structuredClone(raw);
  for(let i=0;i<8;i++){
    raw=D.outcome(raw,'materialRecall',actual[i].tick,null,null,actual[i],{eligible:false});
    assert.equal(raw.confirmed,i===7?1:0);
  }
  assert.equal(raw.pending,null);assert.equal(raw.entries.at(-1)[3],'confirmed');assert.equal(raw.followups,8);
  const altered=structuredClone(actual[0]);altered.energy-=.001;
  const bad=D.outcome(saved,'materialRecall',altered.tick,null,null,altered,{eligible:false});
  assert.equal(bad.confirmed,0);assert.equal(bad.unconfirmed,1);assert.equal(bad.pending,null);
  const shifted=D.outcome(saved,'materialRecall',actual[0].tick,null,null,actual[0],{eligible:false,env:'shift'});
  assert.equal(shifted.unconfirmed,1);assert.equal(shifted.confirmed,0);
});
test('memory cannot bypass safety: direct confirmed evidence authorizes candidate selection only, not commitment',()=>{
  const sig=meta(rows[0]).signature,raw={v:1,mode:'profileRecall',entries:[[10,sig.group,sig.key,'confirmed',8,sig.exact]]};
  assert.equal(choose(rows,0,'profileRecall',12,raw).row,rows[0]);
  const favored=choose(rows,1,'profileRecall',12,raw);assert.equal(favored.row,rows[0]);assert.equal(favored.meta.preferred,1);
  const proposed=structuredClone(state);proposed.live.lastCost+=.001;
  const gate=L.differentiationProfileGate(proposed,state,{i:0,j:1,retained:true,forceSamples:1,rest:1});
  assert.equal(gate.gate,'expense');
});
function fixture(){
  const g=Array(441).fill(0),p=[],ids=[220,...Array.from({length:441},(_,i)=>i).filter(i=>i!==220)].slice(0,225);
  ids.forEach((i,k)=>{g[i]=i===220?15:[55,55,55,63,39,31,47,23][Math.floor(AriLife.noise(4,k,8)*8)];p[i]=[M.quant((k%15-7)*.8),M.quant((Math.floor(k/15)-7)*.8),0];});
  const o=O.read(g),ct=O.connective.read(g);
  for(const i of ids){o.nut[i]=.95;o.stiff[i]=g[i]>>3===6?1:0;o.exc[i]=.9;for(let h=0;h<3;h++){ct.level[h][i]=7;ct.density[h][i]=5;}}
  const b=B.hydrate({...B.seed(),births:ids.length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,[]),org:O.pack(g,o),material:12,connective:O.connective.pack(g,ct)});
  return {...state,energy:.9,live:{...state.live,body:b,reserve:.25,fatigue:.03}};
}
test('R46 default is canonical; record mode preserves exact R45 trajectory, clones stay deterministic and cost/provider guards remain active',()=>{
  const s=fixture(),before=JSON.stringify(s),ordinary=L.step(s),base=L.step(s,{improvements:L.differentiationExperimentPolicy(s,'baseline')});
  assert.deepEqual(ordinary,base);assert.equal(L.developmentPolicy(s).developmentMemoryMode,undefined);
  assert.equal(ordinary.live.developmentMemoryLab,undefined);
  for(const [mode,old] of [['materialRecord','horizon'],['profileRecord','profileExact']]){
    const x=L.step(s,{improvements:L.developmentalMemoryPolicy(s,mode)}),ref=L.step(s,{improvements:L.differentiationExperimentPolicy(s,old)}),{developmentMemoryLab,...live}=x.live;
    assert.deepEqual({...x,live},ref);
  }
  for(const mode of ['materialRecall','materialExplore','profileRecall','profileExplore']){
    const options={improvements:L.developmentalMemoryPolicy(s,mode)},x=L.step(s,options);
    assert.deepEqual(x,L.step(s,options));assert.equal(L.autonomousStatus(x).cloudRequests,L.autonomousStatus(s).cloudRequests);
    assert.equal(M.connected(B.geometry(x.live.body).net).size,B.inspect(x.live.body).n);
    assert.ok((x.live.differentiationLab?.matchedCostDelta||0)<=0);
  }
  for(const [v,opt] of [[s,{dormant:true}],[s,{thinking:true}],[L.challenge(s,'scarcity',s.updatedAt),{}],[L.challenge(s,'shift',s.updatedAt),{}],[{...s,energy:.4},{}]]){
    const x=L.step(v,{...opt,improvements:L.developmentalMemoryPolicy(v,'profileRecall')});assert.equal(x.live.developmentMemoryLab,undefined);
  }
  assert.equal(JSON.stringify(s),before);
});
