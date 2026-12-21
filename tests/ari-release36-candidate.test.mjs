import test from 'node:test';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,O=AriOrganogenesis;
const flags={regulatoryExpression:true,structuralRemodel:true,targetedNeural:true,needCoupling:true};
test('candidate genetic gating retains genome, modulates actual stock and cannot create intake',()=>{
 const g=Array(441).fill(0),p=[];g[220]=31;p[220]=[0,0,0];g[0]=23;p[0]=[.7,0,0];const net=M.graph(g,p),o=O.read(g);
 for(const i of net.ids){o.nut[i]=.90;o.waste[i]=.01;}
 const genes=[];genes[220]=2;genes[0]=2;
 const before=JSON.stringify(genes),params={ambient:0,harvest:0,metabolicActivity:1};
 const a=O.flow(g,net,o,.8,params,[.5,.5,.5,.5],'stable',0,null,null,genes),b=O.flow(g,net,o,.8,{...params,regulatoryExpression:true},[.5,.5,.5,.5],'stable',0,null,null,genes);
 assert.equal(JSON.stringify(genes),before);assert.ok(b.nut.reduce((x,y)=>x+(y||0),0)>a.nut.reduce((x,y)=>x+(y||0),0));assert.equal(b.intake,0);
});
test('all candidates are opt-in, deterministic, retain connectivity and cloud budget',()=>{
 let s=L.create('release36-fixture',0);for(let n=0;n<32;n++)s=L.step(s);const prior=JSON.stringify(s);
 assert.deepEqual(L.step(s),L.step(s,{improvements:{}}));
 let a=structuredClone(s),b=structuredClone(s);for(let n=0;n<12;n++){a=L.step(a,{improvements:flags});b=L.step(b,{improvements:flags});}
 assert.deepEqual(a,b);assert.equal(JSON.stringify(s),prior);assert.equal(L.autonomousStatus(a).cloudRequests,L.autonomousStatus(s).cloudRequests);
 assert.equal(M.connected(B.geometry(a.live.body).net).size,B.inspect(a.live.body).n);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(a)),"release36-fixture",a.updatedAt),a);
 assert.deepEqual(L.step(a,{dormant:true,improvements:flags}).live.body,a.live.body);
});
test('cognition feedback cannot create paid calls or bypass critical/dormant conditions',()=>{
 const s=L.create('release36-safety',0);s.energy=.55;s.live.reserve=.1;s.live.fatigue=.68;s.live.cx.s[0]=2;s.live.cx.s[1]=3;
 for(const opts of [{},{dormant:true},{thinking:true}]){
  const a=L.step(s,{...opts,improvements:flags});assert.equal(L.autonomousStatus(a).cloudRequests,0);
  if(opts.dormant||opts.thinking)assert.equal(L.autonomousStatus(a).localProposals,0);
 }
 const critical={...s,energy:.1,live:{...s.live,reserve:0}};
 assert.equal(L.autonomousStatus(L.step(critical,{improvements:flags})).localProposals,0);
});
