// Viewer sessions contain only a server projection. Owner sessions use the same canonical state via verified commands.
(function(root){
  'use strict';
  const endpoint='/api/ari-owner-intelligence-controls?shared_life=1',L=root.AriLifeRuntime;
  const metrics=s=>{const f=root.AriMorphogenesis.inspect(s.live.body);return {tick:s.tick,activeCycles:s.live.activeCycles,cells:f.n,tissueClusters:f.tissues,supportCells:f.counts[6],muscleCells:f.counts[7],integratedMuscles:f.integratedMuscle,distance:s.live.nav.distance,energy:s.energy,fatigue:s.live.fatigue};};
  function open(id,onChange=()=>{},options={}){
    const owner=options.owner===true,key='arixp.shared-clock.v1:'+id;let state=null,rev=-1,status='Connecting to shared Ari…',stopped=false,mode='idle',timer=null,inFlight=false,rate=1,run=null,history=[],community=0,lastSignal=0,lastTurn='',sequence=Promise.resolve(),wake=null,background=null,lastBackgroundRead=0;
    if(owner)try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))history=saved.filter(x=>Number.isFinite(x?.cycles)&&Number.isFinite(x?.elapsedMs)).slice(0,5);}catch{}
    const saveHistory=()=>{try{localStorage.setItem(key,JSON.stringify(history));}catch{}};
    let sample=null;
    const clockStats=()=>{const data=run,elapsedMs=run?Date.now()-run.startedAt:sample?Date.now()-sample.time:0,cycles=run?run.cycles:sample&&state?Math.max(0,state.live.activeCycles-sample.cycles):0,cyclesPerSecond=elapsedMs?cycles*1000/elapsedMs:0;return {speed:rate,target:data?.target||1,elapsedMs,cycles,cyclesPerSecond,achievedMultiplier:cyclesPerSecond*L.STEP_MS/1000,budgetLimitedPulses:data?.budgetLimitedPulses||0,reason:run?'running':data?.reason||null,computeMs:Number(data?.computeMs)||0,lastBatch:data?.lastBatch||null,biologicalAgeSeconds:(state?.live?.activeCycles||0)*L.STEP_MS/1000};};
    function notify(){if(!stopped)onChange(state,status);}
    function accept(data){
      if(stopped||!data?.success||!data.state?.live?.body||!Number.isFinite(data.revision))return false;
      // Cached public reads cannot rewind a newer observation. Only authoritative server results are rendered.
      if(owner&&Object.hasOwn(data,'background')){background=data.background;lastBackgroundRead=Date.now();}
      if(data.revision>=rev){if(!sample)sample={time:Date.now(),cycles:data.state.live.activeCycles};rev=data.revision;state=data.state;community=Number(data.community)||0;status='Shared Ari · '+community.toLocaleString()+' community signals applied';}
      return true;
    }
    async function headers(){const info=await root.calbuddySupabase?.auth?.getSession?.(),token=info?.data?.session?.access_token;if(!token)throw Error('Sign in required');return {Authorization:'Bearer '+token,'Content-Type':'application/json'};}
    async function request(method,body=null){
      const privateRequest=owner||method==='POST';const r=await fetch(endpoint+(owner&&method==='GET'?'&owner=1':''),{method,headers:privateRequest?await headers():{},...(method==='POST'?{body:JSON.stringify(body),cache:'no-store'}:owner?{cache:'no-store'}:{}),credentials:'same-origin'});
      const data=await r.json().catch(()=>null);if(!r.ok||!data?.success){const e=Error(data?.code||'Shared Ari unavailable');e.code=data?.code;throw e;}
      return data;
    }
    function stopClock(reason){
      if(run){const elapsedMs=Date.now()-run.startedAt;history=[{...run,elapsedMs,reason,end:state?metrics(state):run.start},...history].slice(0,5);saveHistory();run=null;}
      sample=null;rate=1;if(wake){void wake.release().catch(()=>{});wake=null;}reschedule();
    }
    function reschedule(){if(timer!==null)root.clearInterval(timer);if(!stopped)timer=root.setInterval(poll,owner?(rate===100?500:rate===10?1500:4000):15000);}
    async function poll(){
      if(stopped||document.hidden||inFlight)return;
      if(run&&Date.now()-run.startedAt>=300000){stopClock('five-minute limit');notify();}
      const observedRun=run;inFlight=true;
      try{
        const data=owner&&state?await request('POST',{op:'owner',action:'advance',speed:rate}):await request('GET');
        if(owner&&state&&Date.now()-lastBackgroundRead>=60000){lastBackgroundRead=Date.now();try{accept(await request('GET'));}catch{}}
        if(accept(data)&&observedRun){
          const batch=data.clock,cycles=Number(data.completedCycles)||0;
          const stats=run===observedRun?run:history.find(x=>x.startedAt===observedRun.startedAt);
          if(stats){stats.cycles+=cycles;stats.computeMs=(stats.computeMs||0)+(Number(batch?.computeMs)||0);stats.lastBatch=batch||null;if(batch?.limited||!batch&&cycles<(observedRun.target===100?16:5))stats.budgetLimitedPulses++;
            if(stats!==run){stats.elapsedMs=Math.max(stats.elapsedMs,Date.now()-stats.startedAt);stats.end=metrics(state);saveHistory();}}
          if(batch?.protectedWindow&&run===observedRun)stopClock('communication or pending goal');
        }
      }catch(e){if(!stopped){status=e.code==='SHARED_BUSY'?'Shared Ari · another update is in progress':'Shared Ari connection unavailable; keeping last verified view';if(e.code==='SHARED_BUSY'&&run)run.budgetLimitedPulses++;}}
      finally{inFlight=false;notify();}
    }
    async function ownerAction(action,fields={}){
      if(!owner||stopped||!state)return false;
      // Control commands serialize and wait for a foreground batch already in progress.
      const work=async()=>{while(inFlight&&!stopped)await new Promise(r=>root.setTimeout(r,100));if(stopped)return false;inFlight=true;try{const data=await request('POST',{op:'owner',action,...fields});return accept(data);}catch(e){status=e.code==='SHARED_BUSY'?'Shared Ari busy · retry control':'Owner command unavailable';return false;}finally{inFlight=false;notify();}};
      const result=sequence.then(work,work);sequence=result.catch(()=>false);return result;
    }
    function interact(kind,intent=null){
      if(stopped||!state||document.hidden)return false;if(Date.now()-lastSignal<15000){status="Signal cooldown · try again in a few seconds";notify();return false;}
      lastSignal=Date.now();const packet=intent&&Number.isInteger(intent.goal)&&intent.goal>=1&&intent.goal<=3&&Number.isInteger(intent.tick)&&intent.tick<=state.tick&&state.tick-intent.tick<=8?{op:'cognition',kind,goal:intent.goal,tick:intent.tick}:{op:'interaction',kind};void request('POST',packet).then(data=>{if(stopped)return;accept(data);status='Signal accepted · shared Ari';notify();}).catch(e=>{if(stopped)return;status=e.code==='SIGNAL_COOLDOWN'?'Signal cooldown · try again in a few seconds':'Signal not delivered';notify();});return true;
    }
    function visibility(){if(document.hidden){sample=null;if(owner&&rate>1)stopClock('tab hidden');}else void poll();}
    function pagehide(){if(owner&&rate>1)stopClock('page left');}
    document.addEventListener('visibilitychange',visibility);root.addEventListener('pagehide',pagehide);reschedule();void poll();
    return Object.freeze({id,getState:()=>state,getStatus:()=>status,getPerceptionState:()=>!stopped?state:null,clockStats,clockReport:()=>({normalStepMs:L.STEP_MS,stats:clockStats(),currentRun:run&&state?{...run,end:metrics(state)}:null,recentRuns:history.slice(),scope:'shared-server-organism',communitySignalsApplied:community,background:owner?background:null}),
      backgroundStatus:()=>owner?background:null,setHabitatEnabled(enabled){return typeof enabled==='boolean'?ownerAction('habitat',{enabled}):Promise.resolve(false);},setBackgroundEnabled(enabled){return typeof enabled==='boolean'?ownerAction('background',{enabled}):Promise.resolve(false);},
      setClockSpeed(value){if(!owner||!state||stopped||document.hidden||![1,10,100].includes(value)||value>1&&(state.live.comm.trial||state.live.cx.s[16]||state.live.cx.b[0]))return false;if(value===rate)return true;stopClock('speed changed');if(value>1){rate=value;run={target:value,startedAt:Date.now(),cycles:0,budgetLimitedPulses:0,computeMs:0,lastBatch:null,start:metrics(state)};reschedule();void poll();const activeRun=run;if(root.navigator?.wakeLock)void root.navigator.wakeLock.request("screen").then(lock=>{if(stopped||run!==activeRun){void lock.release().catch(()=>{});return;}wake=lock;}).catch(()=>{});}notify();return true;},
      recordConversation(evidence,turnId){if(!evidence||typeof turnId!=='string'||turnId===lastTurn)return false;lastTurn=turnId;return interact(evidence.work>=50?6:5,evidence.intent);},
      async beginAutonomousReview(){if(!owner||rate>1||!state||!await ownerAction('reviewBegin'))return null;const a=state.live.cx.s;if(a[16]!==state.tick+1)return null;return {tick:state.tick,need:a[0],streak:a[1],failures:a[2],telemetry:root.AriBodyPerception?.feedback(state)};},
      finishAutonomousReview(tick,goal){return ownerAction('reviewFinish',{tick,goal});},
      touch(){return owner?ownerAction('respond',{kind:1}):interact(1);},
      setMode(value){mode=value==='thinking'?'thinking':'idle';},suspendSignal(){},
      signTrial(raw,sector,probe=false){return owner?ownerAction('signTrial',{raw,sector,probe}):false;},
      receiveSign(raw,mode=0){if(owner)return ownerAction('sign',{raw,mode});return /^g:[1-4]$/.test(raw)&&interact(6+Number(raw[2]));},
      revealSign(){return false;},respond(kind){return owner?ownerAction('respond',{kind}):interact(kind);},communicationTrial(on){return ownerAction('trial',{on});},challenge(kind){return ownerAction('challenge',{kind});},setCapacity(limit){return ownerAction('capacity',{limit});},isolate(kind){return ownerAction('isolate',{kind});},sync:poll,
      close(){if(stopped)return;stopped=true;if(run)stopClock('session closed');if(timer!==null)root.clearInterval(timer);document.removeEventListener('visibilitychange',visibility);root.removeEventListener('pagehide',pagehide);}
    });
  }
  root.AriSharedLifeSession=Object.freeze({open});
})(globalThis);
