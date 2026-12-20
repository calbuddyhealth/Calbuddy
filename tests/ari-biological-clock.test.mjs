import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
function environment(){
  const store=new Map(),timers=new Map(),docs=new Map(),events=new Map();let now=1000,idx=0,work=0,cost=0;
  class Clock extends Date{static now(){return now;}}
  const document={hidden:false,addEventListener:(k,f)=>docs.set(k,f),removeEventListener:k=>docs.delete(k)};
  const ctx=vm.createContext({Date:Clock,performance:{now:()=>{work+=cost;return work;}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document,setInterval:(fn,ms)=>{timers.set(++idx,{fn,ms});return idx;},clearInterval:i=>timers.delete(i),addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)});
  for(const p of ['ari-life-engine','ari-mechanogenesis','ari-organogenesis','ari-morphogenesis','ari-communication','ari-semiogenesis','ari-life-runtime','ari-life-session','ari-lab-report'])vm.runInContext(read('js/'+p+'.js'),ctx);
  const initial=ctx.AriLifeRuntime.create('owner',now);store.set('arixp.life.v8:owner',JSON.stringify(initial));
  const pulse=(ms)=>{for(const timer of [...timers.values()]){now+=ms??timer.ms;timer.fn();}};
  return {ctx,store,initial,pulse,document,docs,timers,setCost:v=>{cost=v;},now:()=>now};
}
test('owner boost executes real full steps at fixed time steps and handoff retains the same organism',()=>{
  const e=environment(),{ctx,initial,pulse}=e,L=ctx.AriLifeRuntime;
  const session=ctx.AriLifeSession.open('owner',()=>{},{allowAcceleration:true});
  assert.equal(session.setClockSpeed(10),true);
  for(let i=0;i<16;i++)pulse();
  const state=session.getState();assert.equal(state.live.activeCycles,10);assert.equal(state.tick,initial.tick+10);
  assert.equal(state.live.updates,10);assert.equal(state.live.dormantCycles,0);
  let control=initial;for(let i=0;i<10;i++)control=L.step(control,{signalAvailable:false});
  for(const k of ['body','weights','eco','cx','nav','comm','semi'])assert.deepEqual(state.live[k],control.live[k],k);
  assert.equal(session.clockStats().achievedMultiplier,10);assert.ok(state.live.lastCycleAt<=e.now());
  assert.equal(session.respond(2),undefined);assert.equal(session.getState().energy,state.energy);
  assert.equal(session.setClockSpeed(1),true);assert.equal(session.clockReport().recentRuns[0].cycles,10);
  const report=ctx.AriLabReport.liveReport(state,'local',[],session.clockReport());assert.equal(report.biologicalClock.recentRuns[0].end.tick,10);
  session.close();const home=ctx.AriLifeSession.open('owner');assert.equal(home.getState().tick,10);assert.equal(home.setClockSpeed(100),false);pulse();assert.equal(home.getState().tick,11);home.close();assert.equal(e.timers.size,0);
});
test('100x is a target; device budget limits completed cycles, drops backlog and stops on hide',()=>{
  const e=environment(),session=e.ctx.AriLifeSession.open('owner',()=>{},{allowAcceleration:true});assert.equal(session.setClockSpeed(100),true);
  for(let i=0;i<4;i++)e.pulse();assert.equal(session.getState().tick,25);assert.equal(session.clockStats().achievedMultiplier,100);
  e.setCost(25);for(let i=0;i<4;i++)e.pulse();assert.equal(session.getState().tick,29);assert.equal(session.clockStats().budgetLimitedPulses,4);
  e.setCost(0);e.pulse();assert.equal(session.getState().tick,35); // no replay of dropped CPU backlog
  e.document.hidden=true;e.docs.get('visibilitychange')();assert.equal(session.clockStats().speed,1);assert.equal(session.clockReport().recentRuns[0].reason,'tab hidden');
  const tick=session.getState().tick;e.pulse();assert.equal(session.getState().tick,tick);assert.equal(session.setClockSpeed(100),false);session.close();
});
test('a foreground gap stops rather than replaying missed accelerated life; owner can resume normally',()=>{
  const e=environment(),s=e.ctx.AriLifeSession.open('owner',()=>{},{allowAcceleration:true});assert.equal(s.setClockSpeed(100),true);e.pulse();const n=s.getState().tick;e.pulse(10000);assert.equal(s.getState().tick,n);assert.equal(s.clockStats().speed,1);assert.equal(s.clockStats().reason,'foreground interrupted');s.close();
});
test('unconfirmed specimen and active human communication trial cannot accelerate; speed selector is lab-only',()=>{
  const e=environment(),s=e.ctx.AriLifeSession.open('new',()=>{},{allowAcceleration:true});assert.equal(s.setClockSpeed(100),false);s.close();
  const a=e.ctx.AriLifeSession.open('owner',()=>{},{allowAcceleration:true});a.communicationTrial(true);assert.equal(a.setClockSpeed(10),false);a.close();
  assert.match(read('ari-artificial-life-lab.html'),/id="liveClockSpeed" disabled/);assert.doesNotMatch(read('home.html'),/liveClockSpeed/);assert.match(read('js/ari-live-lab.js'),/AriSharedLifeSession\.open\(id,update,\{owner:true\}\)/);
});
