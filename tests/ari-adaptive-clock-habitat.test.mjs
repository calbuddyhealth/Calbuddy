import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {runClockBatch,publicProjection,validOwnerCommand} from '../server/ari-shared-life.js';
import '../js/ari-lab-report.js';
import P from '../js/ari-body-perception.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,O=AriOrganogenesis,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
function fixture(n=121){
  const g=Array(441).fill(0),p=[],e=[],ids=[220,...Array.from({length:441},(_,i)=>i).filter(i=>i!==220)].slice(0,n),w=Math.ceil(Math.sqrt(n));
  ids.forEach((i,j)=>{g[i]=i===220?15:((j%6)+2)*8+6;p[i]=[M.quant(j%w-w/2+(Math.floor(j/w)%2)*.42),M.quant((Math.floor(j/w)-w/2)*.84),0];e[i]=.2;});
  const o=O.read(g);for(const i of ids){o.nut[i]=.8;o.waste[i]=.06;if(g[i]>>3===6)o.stiff[i]=.7;}
  const b=B.hydrate({...B.seed(),births:n-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,e),org:O.pack(g,o),material:8});
  let s=L.create('adaptive-habitat',0);s={...s,energy:.9,live:{...s.live,body:b,reserve:.3,fatigue:.08}};return s;
}
test('clock budgets adapt to measured real cycle duration, with no fabricated cycles or offline acceleration',()=>{
 const simulate=(speed,cost,owner=true,background=false)=>{let now=0;const options=[];const state={tick:100,updatedAt:0};const r=runClockBatch(state,{speed,owner,background,clock:()=>now,step:(s,o)=>{options.push(o);now+=cost;return {...s,tick:s.tick+1,updatedAt:o.now};}});assert.equal(r.state.tick-state.tick,r.steps);assert.equal(r.clock.computeMs,cost*r.steps);assert.equal(r.clock.meanCycleMs,cost);return {...r,options};};
 assert.equal(simulate(1,1100).steps,1);
 assert.equal(simulate(10,1100).steps,1);
 const maximum=simulate(100,1100);assert.equal(maximum.steps,4);assert.equal(maximum.clock.limited,true);assert.ok(maximum.options.every(o=>!o.signalAvailable));
 assert.equal(simulate(100,100).steps,32);assert.equal(simulate(100,100,false,true).steps,1);assert.equal(simulate(100,1100,false).steps,1);
 assert.equal(validOwnerCommand({action:'habitat',enabled:false}),true);assert.equal(validOwnerCommand({action:'habitat',enabled:'false'}),false);
 assert.match(read('ari-artificial-life-lab.html'),/Maximum sustainable/);assert.doesNotMatch(read('home.html'),/id="liveHabitatToggle"/);
});
test('environment varies across patch and season, offers relief under depleted reserves and pauses during owner trials',()=>{
 const base=fixture(),on=L.setHabitat(base,true);
 assert.deepEqual(on.live.body,base.live.body);assert.equal(on.tick,base.tick);assert.equal(on.seed,base.seed);
 const series=Array.from({length:180},(_,age)=>{const s={...on,tick:age,live:{...on.live,activeCycles:age}};return {s,h:L.habitatFor(s,age)};});
 const high=series.reduce((a,b)=>a.h.pressure>b.h.pressure?a:b),low=series.reduce((a,b)=>a.h.pressure<b.h.pressure?a:b);
 assert.ok(high.h.pressure>.35&&high.h.pressure<=.66&&low.h.pressure<.15);
 const h=L.habitatStatus(high.s);assert.ok(new Set(h.patchPressure).size>1);
 const disabled=L.setHabitat(high.s,false);
 for(let i=0;i<4;i++)assert.ok(L.field(high.s,high.s.tick,'stable',i)<L.field(disabled,disabled.tick,'stable',i));
 const depleted={...high.s,energy:.20,live:{...high.s.live,reserve:.05,fatigue:.65}};assert.equal(L.habitatFor(depleted).pressure,0);
 assert.equal(L.habitatFor(high.s,high.s.tick,'scarcity').pressure,0);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(high.s)),'adaptive-habitat',high.s.updatedAt).live.hab,high.s.live.hab);
 assert.deepEqual(publicProjection(high.s).live.hab,high.s.live.hab);
});
test('physical environmental pressure consumes real local stock, protected surfaces reduce wear, and full active cycles persist measured costs',()=>{
 const s=L.setHabitat(fixture(),true),v=B.geometry(s.live.body),p={energy:.9,reserve:.3,ambient:.022,harvest:.02,habitat:{pressure:.60}};
 const base=O.flow(v.g,v.net,v.organ,p.energy,{...p,habitat:null},[.5,.5,.5,.5],'stable',0);
 const exposed=O.flow(v.g,v.net,v.organ,p.energy,p,[.5,.5,.5,.5],'stable',0);
 const shield={protection:Array(441).fill(.7),intake:Array(441).fill(1),outlet:Array(441).fill(1)};
 const protectedFlow=O.flow(v.g,v.net,v.organ,p.energy,p,[.5,.5,.5,.5],'stable',0,null,null,null,null,null,null,null,shield);
 assert.ok(exposed.environmentalWear>0&&protectedFlow.environmentalWear<exposed.environmentalWear);
 const stock=f=>v.net.ids.reduce((a,i)=>a+f.nut[i]+f.waste[i],0);assert.ok(Math.abs(stock(exposed)-stock(base))<1e-9);
 let x=s;for(let i=0;i<5;i++)x=L.step(x);
 assert.equal(x.live.hab.cycles,5);assert.ok(x.live.hab.lastWear>0&&x.live.hab.lastCost>0);
 const h=L.habitatStatus(x),projection=publicProjection(x);assert.equal(h.enabled,true);assert.deepEqual(projection.live.hab,x.live.hab);
 assert.equal(P.observe(x).habitat.length,10);
 assert.equal(AriLabReport.liveReport(x,'test').ecology.habitat.cycles,5);
 const dormant=L.step(x,{dormant:true});assert.deepEqual(dormant.live.hab,x.live.hab);assert.deepEqual(dormant.live.body,x.live.body);
 const stopped=L.step(L.setHabitat(x,false));assert.equal(stopped.live.hab.cycles,x.live.hab.cycles);
});


test('owner clock reports only confirmed cycles and measured compute, stops on hide, and sends protected controls',async()=>{
  let now=10000,state=L.create('clock-owner',1000),rev=1,nextId=0;
  const timers=new Map(),docs=new Map(),calls=[];
  const document={hidden:false,addEventListener:(k,v)=>docs.set(k,v),removeEventListener:k=>docs.delete(k)};
  const ctx=vm.createContext({Date:class extends Date{static now(){return now;}},document,setInterval:(fn,ms)=>{timers.set(++nextId,{fn,ms});return nextId;},clearInterval:k=>timers.delete(k),setTimeout,addEventListener(){},removeEventListener(){},localStorage:{getItem:()=>null,setItem(){}},AriLifeRuntime:L,AriMorphogenesis:B,calbuddySupabase:{auth:{getSession:async()=>({data:{session:{access_token:'owner-session'}}})}},fetch:async(_url,opt)=>{
    const command=opt.body?JSON.parse(opt.body):null;calls.push(command);
    let clock=null,completedCycles=0;if(command?.action==='advance'){completedCycles=command.speed===100?4:1;now+=3200;for(let i=0;i<completedCycles;i++)state=L.step(state,{signalAvailable:false});rev++;clock={mode:command.speed,batchLimit:32,budgetMs:4500,computeMs:3200,meanCycleMs:800,limited:true};}
    if(command?.action==='habitat'){state=L.setHabitat(state,command.enabled);rev++;}
    return {ok:true,json:async()=>({success:true,state,revision:rev,community:0,completedCycles,clock,background:{enabled:true}})};
  }});
  vm.runInContext(read('js/ari-shared-life-session.js'),ctx);
  const session=ctx.AriSharedLifeSession.open('owner',()=>{},{owner:true});await new Promise(setImmediate);
  assert.equal(session.setClockSpeed(100),true);await new Promise(setImmediate);
  assert.equal(session.clockStats().cycles,4);assert.equal(session.clockStats().computeMs,3200);assert.equal(session.clockStats().lastBatch.meanCycleMs,800);assert.equal(session.clockStats().biologicalAgeSeconds,16);
  document.hidden=true;docs.get('visibilitychange')();assert.equal(session.clockStats().speed,1);assert.equal(session.clockReport().recentRuns[0].reason,'tab hidden');assert.equal(session.clockReport().recentRuns[0].cycles,4);
  document.hidden=false;assert.equal(await session.setHabitatEnabled(true),true);assert.equal(session.getState().live.hab.enabled,true);assert.deepEqual(calls.at(-1),{op:'owner',action:'habitat',enabled:true});session.close();assert.equal(timers.size,0);
});
