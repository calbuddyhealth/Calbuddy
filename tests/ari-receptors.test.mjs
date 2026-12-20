import test from 'node:test';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';import '../js/ari-lab-report.js';
import P from '../js/ari-body-perception.js';import {publicProjection} from '../server/ari-shared-life.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,R=O.receptors,C=O.cns,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const p={energy:.76,reserve:.22,metabolicActivity:1,ambient:0,harvest:0,fatigue:.1,cognitive:{work:0,gap:0,memory:0},error:.65},cues=[.5,.5,.5,.5],rich=[.92,.09,.04,.26],baseline=[.81,.19,.14,.36];
function fixture(disconnected=true){
 const g=Array(441).fill(0),pos=[],matrix=[];
 for(const [i,k,x,y] of [[220,1,0,-1],[0,4,0,0],[1,4,0,1],[2,4,1,0],[3,3,1,1],[4,5,-1,0],[5,7,2,0],[6,2,2,1],...(disconnected?[[7,4,12,12]]:[])]){g[i]=8*k+7;pos[i]=[x,y,0];matrix[i]=.1;}
 const net=M.graph(g,pos),o=O.read(g);for(const i of net.ids){o.nut[i]=.83;o.waste[i]=.045;o.exc[i]=0;}
 o.h[0]=-5;o.h[1]=-5;
 const brain=C.read(g);for(const i of [0,1,2])brain.level[i]=8;brain.t[1]=1;
 return {g,pos,matrix,net,o,brain:C.pack(g,brain)};
}
function plan(f,raw,params=p,r=rich,b=baseline,brain=f.brain,advance=true,t=1){return R.plan(f.g,f.net,f.pos,f.o,params,raw,brain,0,r,b,()=>.5,t,advance);}
function train(f,params=p,r=rich,b=baseline,brain=f.brain){let raw;for(let i=0;i<8;i++){const q=plan(f,raw,params,r,b,brain,true,i);raw=R.pack(f.g,q.state);}return raw;}
test('receptor competence emerges from repeated measured stimuli; only physical pathways reach qualified centers',()=>{
 const f=fixture(),first=plan(f,null);assert.equal(first.cost,0);assert.ok(first.state.level.some(x=>x===1));
 const raw=train(f),m=R.inspect(f.g,raw);
 assert.ok(m.competent[0]>0&&m.routed[0]>0&&m.connectedCenters===1);
 const q=plan(f,raw);assert.ok(q.cost>0&&q.cost<=.0012&&q.hasInfluence);
 assert.equal(q.alerts[7],undefined);assert.ok(q.state.level[7]>=4); // sampled locally, disconnected
 const noBrain=plan(f,raw,p,rich,baseline,null);assert.equal(noBrain.hasInfluence,false);assert.deepEqual(noBrain.cues,baseline);
 assert.equal(plan(f,raw,{...p,energy:.15}).cost,0);
 assert.equal(R.plan(f.g,f.net,f.pos,f.o,p,raw,f.brain,4,rich,baseline,()=>.5,1).cost,0);
 const action=q.samples[0].observations[0]!==undefined?0:Number(Object.keys(q.samples[0].observations)[0]),actual=rich[action];
 assert.ok(Math.abs(q.cues[action]-actual)<Math.abs(baseline[action]-actual));
 R.learn(q,action,actual,true);const after=R.inspect(f.g,R.pack(f.g,q.state));
 assert.ok(after.calibrationUpdates>0&&after.lastCueError<after.lastBaselineError&&after.changedChoices===1);
 const same=plan(f,raw,p,rich,baseline,f.brain,false);assert.deepEqual(R.read(f.g,raw).level,same.state.level);
 console.log('Calibrated chemical sensing',after.lastCueError,after.lastBaselineError,JSON.stringify(after.competent),JSON.stringify(after.routed));
});
test('stimulus and actual tissue placement determine modality; pressure, muscles and injury have distinct affordances',()=>{
 const touch=fixture(false);touch.o.h[0]=2.5;touch.o.h[1]=2.6;
 const mt=R.inspect(touch.g,train(touch,{...p,error:0},[.4,.4,.4,.4]));assert.ok(mt.competent[1]>0&&mt.obstacleRisk.some(v=>v>0));
 const proprio=fixture(false);proprio.o.exc[5]=1;proprio.o.h[3]=.35;
 const mp=R.inspect(proprio.g,train(proprio,{...p,error:0},[.4,.4,.4,.4]));assert.ok(mp.competent[2]>0&&mp.bodyStrain>0);
 const internal=fixture(false);internal.o.waste[0]=.64;internal.o.waste[1]=.65;internal.o.waste[2]=.64;
 const mi=R.inspect(internal.g,train(internal,{...p,error:0},[.4,.4,.4,.4]));assert.ok(mi.competent[3]>0&&mi.internalDistress>0);
 console.log('Stimulus-specific competence',mt.competent,mp.competent,mi.competent);
});
test('runtime uses routed measurements, charges real work, preserves identity and publishes cognitive/owner observations',()=>{
 const f=fixture(false),{g,pos,matrix,o}=f,b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,pos,matrix),org:O.pack(g,o),material:4});
 const geom=B.geometry(b),x={...geom,pos:geom.p,o:geom.organ,brain:f.brain},raw=train(x),seed=L.create('receptor',Date.now()),s={...seed,energy:.76,live:{...seed.live,body:{...b,rec:raw,cns:f.brain},reserve:.22}};
 const pre=JSON.stringify(s),perceived=L.senses(s,s.tick+1,'stable',true,true),legacy=L.senses(s,s.tick+1,'stable',false);
 assert.ok(perceived.receptors.hasInfluence);assert.notDeepEqual(perceived.cues,legacy.cues);assert.equal(JSON.stringify(s),pre);
 const next=L.step(s),off=L.step(s,{sensory:false}),m=B.inspect(next.live.body).receptors;
 assert.ok(m.cost>0&&m.sampledCells>0&&next.live.body.rec);assert.deepEqual(B.hydrate(next.live.body),next.live.body);assert.equal(B.inspect(off.live.body).receptors.cost,0);
 assert.equal(P.feedback(next).receptors.length,27);assert.equal(P.observe(next).receptors.length,27);
 assert.ok(P.relevant('Do you have a sensory system?'));assert.equal(AriLabReport.liveReport(next,'fixture').receptors.sampledCells,m.sampledCells);
 assert.deepEqual(publicProjection(next).live.body.rec,next.live.body.rec);assert.ok(Buffer.byteLength(JSON.stringify(next))<65536);
 assert.equal(P.normalizeFeedback({...P.feedback(next),receptors:['unsafe raw command']}).receptors,undefined);
 const dormant=L.step(next,{dormant:true});assert.deepEqual(dormant.live.body,next.live.body);
});
