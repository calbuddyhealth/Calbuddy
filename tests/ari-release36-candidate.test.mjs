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
test('explicit candidate arms are deterministic, retain connectivity and cloud budget',()=>{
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

function mature(){
 const g=Array(441).fill(0),p=[],e=[],chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
 const ids=[220,...Array.from({length:441},(_,i)=>i).filter(i=>i!==220)].slice(0,121);
 ids.forEach((id,k)=>{g[id]=id===220?15:(((k%6)+2)*8+7);p[id]=[M.quant((k%11)-5),M.quant((Math.floor(k/11)-5)*.84),0];e[id]=.2;});
 const o=O.read(g);for(const i of ids){o.nut[i]=.95;o.stiff[i]=g[i]>>3===6?1:0;}
 const s=L.create("release36-guard",0),body=B.hydrate({...B.seed(),births:120,grid:O.legacy(g).map(x=>chars[x]).join(""),mech:M.pack(g,p,e),org:O.pack(g,o),material:12});
 return {...s,energy:.78,live:{...s.live,body,reserve:.18,fatigue:.1}};
}
test('live guard gates all candidates in environmental and physiological stress and preserves explicit control',()=>{
 const s=mature();assert.equal(B.inspect(s.live.body).n,121);
 assert.ok(L.developmentPolicy(s).regulatoryExpression&&L.developmentPolicy(s).needCoupling);
 for(const [x,opts] of [[L.challenge(s,"scarcity",s.updatedAt),{}],[L.challenge(s,"shift",s.updatedAt),{}],[{...s,energy:.60},{}],[{...s,live:{...s.live,reserve:.04}},{}],[{...s,live:{...s.live,fatigue:.7}},{}],[s,{dormant:true}],[s,{thinking:true}]]){
  assert.deepEqual(L.developmentPolicy(x,opts),{});
  assert.deepEqual(L.step(x,opts),L.step(x,{...opts,improvements:{}}));
 }
 const initial=JSON.stringify(s),on=L.step(s),direct=L.step(s,{improvements:L.developmentPolicy(s)});
 assert.deepEqual(on,direct);assert.equal(JSON.stringify(s),initial);
 assert.equal(L.autonomousStatus(on).cloudRequests,L.autonomousStatus(s).cloudRequests);
 assert.equal(M.connected(B.geometry(on.live.body).net).size,B.inspect(on.live.body).n);
});
