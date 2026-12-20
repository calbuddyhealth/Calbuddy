// Shared account organism session used by Home and the owner live laboratory.
// RLS isolates the owner's authenticated row; no paid requests.
(function(root){
  "use strict";
  const life=root.AriLifeRuntime,TABLE="ari_life_organisms",PREFIX="arixp.life.v8:",PREVIOUS="arixp.life.v7:",OLDER="arixp.life.v6:",SECOND="arixp.life.v5:",THIRD="arixp.life.v4:",FOURTH="arixp.life.v3:",FIFTH="arixp.life.v2:",LEGACY="arixp.life.v1:";
  // Fixed-size biological steps; wall time only schedules work. Never multiply dt or age.
  const CLOCK_SPEEDS=[1,10,100],CLOCK_PULSE=250,CLOCK_BUDGET=18,CLOCK_MAX_STEPS=8,CLOCK_DURATION=300000;
  const perf=()=>root.performance?.now?.()??Date.now();
  function clockSummary(s){const f=root.AriMorphogenesis.inspect(s.live.body);return {tick:s.tick,activeCycles:s.live.activeCycles,cells:f.n,tissueClusters:f.tissues,supportCells:f.counts[6],muscleCells:f.counts[7],integratedMuscles:f.integratedMuscle,distance:s.live.nav.distance,energy:s.energy,fatigue:s.live.fatigue};}
  function open(id,onChange=()=>{},options={}){
    const key=PREFIX+id,prevKey=PREVIOUS+id,olderKey=OLDER+id,secondKey=SECOND+id,thirdKey=THIRD+id,fourthKey=FOURTH+id,fifthKey=FIFTH+id,legacyKey=LEGACY+id,marker=key+":unconfirmed",legacyMarker=key+":legacy",languageMarker=key+":language-legacy",navMarker=key+":navigation-legacy",depthMarker=key+":depth-legacy",cogMarker=key+":cognition-legacy",cellMarker=key+":cell-learning-legacy",collectiveMarker=key+":collective-legacy",seed=root.AriLife.seedFor(id);
    let stopped=false,mode="idle",lastWrite=0,inFlight=false,pending=false,handle=null,syncStatus="Local state";
    const clockKey=key+":clock-runs";let rate=1,run=null,credit=0,lastPulse=0,lastPaint=0,nextEligible=0,clockHistory=[];
    if(options.allowAcceleration===true)try{const saved=JSON.parse(localStorage.getItem(clockKey)||"[]");if(Array.isArray(saved))clockHistory=saved.filter(r=>CLOCK_SPEEDS.includes(r?.target)&&Number.isFinite(r?.cycles)&&Number.isFinite(r?.elapsedMs)&&r?.start&&r?.end).slice(0,5);}catch{}
    const client=()=>root.calbuddySupabase;
    function rawLocal(){try{return JSON.parse(localStorage.getItem(key)||localStorage.getItem(prevKey)||localStorage.getItem(olderKey)||localStorage.getItem(secondKey)||localStorage.getItem(thirdKey)||localStorage.getItem(fourthKey)||localStorage.getItem(fifthKey)||localStorage.getItem(legacyKey)||"null");}catch{return null;}}
    const valid=raw=>raw?.version===1&&raw.seed===seed&&Number.isFinite(raw.updatedAt);
    const scaled=raw=>raw?.live?.body?.scale===1;
    const language=raw=>typeof raw?.live?.comm?.e==="string"&&raw.live.comm.e.length===600;
    const navigation=raw=>raw?.live?.nav?.v===1&&typeof raw.live.nav.atlas==="string"&&raw.live.nav.atlas.length===16;
    const hasDepth=raw=>typeof raw?.live?.body?.mech?.z==="string";
    const hasCognition=raw=>raw?.live?.cx?.v===1&&Array.isArray(raw.live.cx.q)&&raw.live.cx.q.length===3&&Array.isArray(raw.live.cx.a)&&raw.live.cx.a.length===7&&typeof raw.live.cx.p==="string"&&raw.live.cx.p.length===30;
    const hasCellLearning=raw=>{const b=raw?.live?.body,m=b?.cellMind;return m?.v===1&&typeof b?.grid==="string"&&typeof m.c==="string"&&m.c.length===b.grid.replace(/A/g,"").length*6&&/^(?:[A-Za-z0-9_-]{5}[A-Za-v])+$/.test(m.c)&&Array.isArray(m.t)&&m.t.length===12;};
    const hasCollective=raw=>{const b=raw?.live?.body,m=b?.collective;return m?.v===3&&typeof b?.grid==="string"&&typeof m.c==="string"&&m.c.length===b.grid.replace(/A/g,"").length*5&&/^[A-Za-z0-9_-]+$/.test(m.c)&&Array.isArray(m.t)&&m.t.length===24&&m.t.every(Number.isFinite)&&/^[A-Za-z0-9_-]{4}$/.test(raw.live.eco||"")&&[441,1000].includes(b.grid.length)&&/^[A-Za-z0-9_-]+$/.test(b.grid)&&root.AriOrganogenesis.genetics.valid(root.AriMorphogenesis.decode(b),b.genetics)&&Array.isArray(raw.live.cx?.b)&&raw.live.cx.b.length===10&&raw.live.cx.b.every(Number.isInteger)&&Array.isArray(raw.live.cx?.s)&&raw.live.cx.s.length===18&&raw.live.cx.s.every(Number.isInteger);};
    const initial=rawLocal();let provisional=!valid(initial),legacySource=!scaled(initial),languageSource=!language(initial),navSource=!navigation(initial),depthSource=!hasDepth(initial),cogSource=!hasCognition(initial),cellSource=!hasCellLearning(initial),collectiveSource=!hasCollective(initial);
    try{provisional=provisional||localStorage.getItem(marker)==="1"||(!localStorage.getItem(key)&&(localStorage.getItem(prevKey+":unconfirmed")==="1"||localStorage.getItem(olderKey+":unconfirmed")==="1"||localStorage.getItem(secondKey+":unconfirmed")==="1"||localStorage.getItem(thirdKey+":unconfirmed")==="1"||localStorage.getItem(fourthKey+":unconfirmed")==="1"||localStorage.getItem(fifthKey+":unconfirmed")==="1"||localStorage.getItem(legacyKey+":unconfirmed")==="1"));legacySource=legacySource||localStorage.getItem(legacyMarker)==="1";languageSource=languageSource||localStorage.getItem(languageMarker)==="1";navSource=navSource||localStorage.getItem(navMarker)==="1";depthSource=depthSource||localStorage.getItem(depthMarker)==="1";cogSource=cogSource||localStorage.getItem(cogMarker)==="1";cellSource=cellSource||localStorage.getItem(cellMarker)==="1";collectiveSource=collectiveSource||localStorage.getItem(collectiveMarker)==="1";}catch{}
    let state=life.catchUp(life.hydrate(initial,id));
    function notify(){if(!stopped)onChange(state,syncStatus);}
    function importSnapshot(raw){
      if(!valid(raw)||!language(raw)||raw.updatedAt<=state.updatedAt||(!navSource&&!navigation(raw))||(!depthSource&&!hasDepth(raw))||(!cogSource&&!hasCognition(raw))||(!cellSource&&!hasCellLearning(raw))||(!collectiveSource&&!hasCollective(raw))||(!scaled(raw)&&root.AriMorphogenesis.inspect(state.live.body).n>100))return false;
      finishClock("account state reconciled");state=life.hydrate(raw,id);return true;
    }
    function save(mergeLocal=true,paint=true){
      if(stopped)return;
      if(mergeLocal)importSnapshot(rawLocal());
      try{if(provisional)localStorage.setItem(marker,"1");else localStorage.removeItem(marker);if(legacySource)localStorage.setItem(legacyMarker,"1");else localStorage.removeItem(legacyMarker);if(languageSource)localStorage.setItem(languageMarker,"1");else localStorage.removeItem(languageMarker);if(navSource)localStorage.setItem(navMarker,"1");else localStorage.removeItem(navMarker);if(depthSource)localStorage.setItem(depthMarker,"1");else localStorage.removeItem(depthMarker);if(cogSource)localStorage.setItem(cogMarker,"1");else localStorage.removeItem(cogMarker);if(cellSource)localStorage.setItem(cellMarker,"1");else localStorage.removeItem(cellMarker);if(collectiveSource)localStorage.setItem(collectiveMarker,"1");else localStorage.removeItem(collectiveMarker);localStorage.setItem(key,JSON.stringify(state));}
      catch{syncStatus="Device storage unavailable";}
      if(paint)notify();
    }
    function nextTime(){return Math.max(Date.now(),state.updatedAt+1);}
    async function sync(force=false){
      if(stopped||(!force&&document.hidden))return;
      if(inFlight){if(force)pending=true;return;}
      if(!force&&Date.now()-lastWrite<120000)return;
      if(!client()){syncStatus="Local only · cloud unavailable";notify();return;}
      lastWrite=Date.now();inFlight=true;
      try{
        const {data,error}=await client().from(TABLE).select("state").eq("user_id",id).maybeSingle();
        if(stopped)return;
        if(error)throw error;
        const remote=data?.state;
        // A new device's provisional organism must NEVER overwrite an existing cloud lifetime.
        if(provisional||(valid(remote)&&((legacySource&&scaled(remote))||(languageSource&&language(remote))||(navSource&&navigation(remote))||(depthSource&&hasDepth(remote))||(cogSource&&hasCognition(remote))||(cellSource&&hasCellLearning(remote))||(collectiveSource&&hasCollective(remote))))){
          provisional=false;
          if(valid(remote)){
            finishClock("cloud state restored");state=life.catchUp(life.hydrate(remote,id));legacySource=!scaled(remote);languageSource=!language(remote);navSource=!navigation(remote);depthSource=!hasDepth(remote);cogSource=!hasCognition(remote);cellSource=!hasCellLearning(remote);collectiveSource=!hasCollective(remote);syncStatus="Existing cloud organism restored";save(false);return;
          }
          save();
        }
        let snapshot=state;
        if(remote&&valid(remote)&&remote.updatedAt>snapshot.updatedAt){
          if(importSnapshot(remote)||(languageSource&&!language(remote)&&scaled(remote)&&valid(remote)&&(state=life.hydrate(remote,id)))){finishClock("cloud state reconciled");legacySource=!scaled(remote);languageSource=!language(remote);navSource=!navigation(remote);depthSource=!hasDepth(remote);cogSource=!hasCognition(remote);cellSource=!hasCellLearning(remote);collectiveSource=!hasCollective(remote);save(false);syncStatus="Cloud state reconciled";notify();return;}
          // A legacy cloud write cannot replace an already expanded local organism.
          if((!scaled(remote)&&root.AriMorphogenesis.inspect(state.live.body).n>100)||(!navSource&&!navigation(remote))||(!depthSource&&!hasDepth(remote))||(!cogSource&&!hasCognition(remote))||(!cellSource&&!hasCellLearning(remote))||(!collectiveSource&&!hasCollective(remote))){state={...state,updatedAt:Math.max(Date.now(),remote.updatedAt+1)};snapshot=state;save(false);}else return;
        }
        // Conditional update guards against a concurrent write from another device.
        if(remote&&valid(remote)&&remote.updatedAt===snapshot.updatedAt&&remote.live?.v===life.VERSION&&remote.live?.body?.v===1&&scaled(remote)&&remote.live?.body?.mech?.v===1&&remote.live?.body?.org?.v===1&&remote.live?.comm?.v===1&&remote.live?.semi?.v===1&&language(remote)&&navigation(remote)&&hasDepth(remote)&&hasCognition(remote)&&hasCellLearning(remote)&&hasCollective(remote)){
          if(legacySource||languageSource||navSource||depthSource||cogSource||cellSource||collectiveSource){legacySource=false;languageSource=false;navSource=false;depthSource=false;cogSource=false;cellSource=false;collectiveSource=false;save(false);}syncStatus="Cloud synced";notify();return;
        }
        let result;
        if(remote)result=await client().from(TABLE).update({state:snapshot}).eq("user_id",id).eq("state->>updatedAt",String(remote.updatedAt)).select("user_id");
        else result=await client().from(TABLE).upsert({user_id:id,state:snapshot},{onConflict:"user_id",ignoreDuplicates:true}).select("user_id");
        if(stopped)return;
        if(result.error)throw result.error;
        if(result.data?.length){legacySource=false;languageSource=false;navSource=false;depthSource=false;cogSource=false;cellSource=false;collectiveSource=false;save(false);}
        syncStatus=result.data?.length?"Cloud synced":"Local state · concurrent write; will reconcile";
        notify();
      }catch{if(!stopped){syncStatus="Local state · cloud retry pending";notify();}}
      finally{
        inFlight=false;
        if(pending&&!stopped){pending=false;void sync(true);}
      }
    }
    function clockStats(){
      const data=run||clockHistory[0];if(!data)return {speed:rate,cycles:0,elapsedMs:0,cyclesPerSecond:0,achievedMultiplier:0};
      const elapsedMs=run?Math.max(0,Date.now()-run.startedAt):data.elapsedMs,cycles=data.cycles;
      const cyclesPerSecond=elapsedMs>0?cycles*1000/elapsedMs:0;
      return {speed:rate,target:data.target,cycles,elapsedMs,cyclesPerSecond,achievedMultiplier:cyclesPerSecond*life.STEP_MS/1000,budgetLimitedPulses:data.budgetLimitedPulses,reason:run?"running":data.reason};
    }
    function finishClock(reason){
      if(!run)return;
      const endedAt=Date.now();clockHistory=[{...run,endedAt,elapsedMs:Math.max(0,endedAt-run.startedAt),reason,end:clockSummary(state)},...clockHistory].slice(0,5);
      run=null;rate=1;credit=0;try{localStorage.setItem(clockKey,JSON.stringify(clockHistory));}catch{}
      if(handle!==null)root.clearInterval(handle);handle=root.setInterval(tick,life.STEP_MS);
    }
    function setClockSpeed(value){
      if(stopped||options.allowAcceleration!==true||!CLOCK_SPEEDS.includes(value)||document.hidden||mode==="thinking")return false;
      if(value===rate)return true;
      importSnapshot(rawLocal());
      // An unconfirmed device must not speed up a provisional replacement for an existing lifetime.
      if(value>1&&(provisional||state.live.comm.trial||state.live.cx.s[16]||state.live.cx.b[0]))return false;
      finishClock("speed changed");
      if(value>1){
        state=life.suspendCommunication(state,nextTime());
        rate=value;lastPulse=Date.now();lastPaint=lastPulse;nextEligible=lastPulse;credit=0;
        run={target:value,startedAt:lastPulse,cycles:0,budgetLimitedPulses:0,start:clockSummary(state)};
        if(handle!==null)root.clearInterval(handle);handle=root.setInterval(tick,CLOCK_PULSE);
      }
      save(false);return true;
    }
    function tick(){
      if(stopped||document.hidden)return;
      const imported=importSnapshot(rawLocal()),now=Date.now(),elapsed=now-state.live.lastCycleAt;
      if(rate>1){
        // A foreground gap is not a promise to replay thousands of missed cycles.
        if(now-lastPulse>2000||now-run.startedAt>=CLOCK_DURATION||provisional||imported){finishClock(imported?"account state reconciled":now-run.startedAt>=CLOCK_DURATION?"five-minute limit":"foreground interrupted");save(false);void sync();return;}
        if(now<nextEligible){lastPulse=now;credit=0;run.budgetLimitedPulses++;return;}
        credit=Math.min(CLOCK_MAX_STEPS,credit+Math.max(0,now-lastPulse)*rate/life.STEP_MS);lastPulse=now;
        const target=Math.floor(credit),allowed=Math.min(target,Math.max(0,now-state.updatedAt)),start=perf();let done=0;
        while(done<allowed&&(done===0||perf()-start<CLOCK_BUDGET)){
          // Keep the original metabolic, genetic, physical, ecological and local neural update.
          // External communication is suspended: do not synthesize failed human responses.
          state=life.step(state,{now:now-allowed+done+1,signalAvailable:false});done++;run.cycles++;
        }
        credit-=target; // discard CPU-limited backlog, retain fractional scheduling credit
        if(done<target)run.budgetLimitedPulses++;
        // A single large-body update cannot be interrupted. Back off proportionally
        // after an expensive slice rather than monopolizing the UI thread.
        const workMs=Math.max(0,Date.now()-now);if(workMs>CLOCK_BUDGET)nextEligible=now+Math.max(CLOCK_PULSE,4*workMs);
        if(done){const paint=now-lastPaint>=1000;if(paint)lastPaint=now;save(false,paint);void sync();}
        return;
      }
      if(elapsed<life.STEP_MS){if(imported)notify();return;}
      state=elapsed>=life.STEP_MS*2?life.catchUp(state,now):life.step(state,{now,thinking:mode==="thinking",signalAvailable:options.canSignal?.()!==false});
      save();void sync();
    }
    function onStorage(e){if(!stopped&&e.key===key&&importSnapshot(rawLocal())){finishClock("account state reconciled");notify();}}
    function onVisibility(){if(stopped)return;if(document.hidden){finishClock("tab hidden");state=life.suspendCommunication(state,nextTime());save();}else{importSnapshot(rawLocal());state=life.catchUp(state);save();void sync();}}
    function onHide(){if(!stopped){finishClock("page left");state=life.suspendCommunication(state,nextTime());save();}}
    root.addEventListener("storage",onStorage);root.addEventListener("pagehide",onHide);
    document.addEventListener("visibilitychange",onVisibility);
    handle=root.setInterval(tick,life.STEP_MS);
    save();void sync(true);
    return Object.freeze({
      id,getState:()=>state,getStatus:()=>syncStatus,clockStats,setClockSpeed,clockReport:()=>({normalStepMs:life.STEP_MS,stats:clockStats(),currentRun:run?{...run,end:clockSummary(state)}:null,recentRuns:clockHistory.slice()}),getPerceptionState:()=>!stopped&&!provisional?state:null,
      recordConversation(evidence,turnId){
        if(stopped||provisional)return false;
        importSnapshot(rawLocal());const next=life.recordConversation(state,evidence,turnId,nextTime());if(next===state)return false;
        state=next;cogSource=false;save(false);return true;
      },
      beginAutonomousReview(){
        if(stopped||provisional||document.hidden||mode==="thinking"||rate>1)return null;
        importSnapshot(rawLocal());const next=life.beginAutonomousReview(state,nextTime());if(next===state)return null;
        state=next;save(false);return {tick:state.tick,need:state.live.cx.s[0],streak:state.live.cx.s[1],failures:state.live.cx.s[2],telemetry:root.AriBodyPerception?.feedback(state)};
      },
      finishAutonomousReview(tick,goal){
        if(stopped||provisional)return false;
        importSnapshot(rawLocal());const next=life.finishAutonomousReview(state,tick,document.hidden||mode==="thinking"?0:goal,nextTime());if(next===state)return false;
        state=next;save(false);void sync();return true;
      },
      touch(){if(stopped)return;importSnapshot(rawLocal());state=life.touch(state,nextTime());save();void sync();},
      setMode(value){if(stopped)return;const next=value==="thinking"?"thinking":"idle";
        if(next==="thinking"&&mode!=="thinking"){finishClock("conversation started");importSnapshot(rawLocal());state=life.thinkingSignal(state,nextTime());save();}
        mode=next;
      },
      suspendSignal(){if(stopped)return;importSnapshot(rawLocal());const next=life.suspendCommunication(state,nextTime());if(next!==state){state=next;save();}},
      signTrial(raw,sector,probe=false){if(stopped||rate>1||!Number.isInteger(sector)||sector<0||sector>3)return false;importSnapshot(rawLocal());const heard=life.receiveSign(state,raw,probe?2:1,nextTime());if(heard===state)return false;state=life.revealSign(heard,sector,Math.max(heard.updatedAt+1,Date.now()));save();void sync();return true;},
      receiveSign(raw,mode=0){if(stopped||rate>1)return false;importSnapshot(rawLocal());const next=life.receiveSign(state,raw,mode,nextTime());if(next===state)return false;state=next;save();void sync();return true;},
      revealSign(sector){if(stopped||rate>1)return false;importSnapshot(rawLocal());const next=life.revealSign(state,sector,nextTime());if(next===state)return false;state=next;save();void sync();return true;},
      respond(kind){if(stopped||rate>1)return;importSnapshot(rawLocal());state=life.respond(state,kind,nextTime());save();void sync();},
      communicationTrial(on){if(stopped||rate>1)return;importSnapshot(rawLocal());state=life.communicationTrial(state,on,nextTime());save();void sync(true);},
      challenge(kind){if(stopped)return;importSnapshot(rawLocal());state=life.challenge(state,kind,nextTime());save();void sync(true);},
      setCapacity(limit){if(stopped)return;importSnapshot(rawLocal());state=life.setCapacity(state,limit,nextTime());save();void sync(true);},
      isolate(kind){if(stopped)return;importSnapshot(rawLocal());state=life.isolate(state,kind,nextTime());save();void sync(true);},
      sync:()=>sync(true),
      close(){if(stopped)return;finishClock("session closed");importSnapshot(rawLocal());state=life.suspendCommunication(state,nextTime());save();stopped=true;root.clearInterval(handle);root.removeEventListener("storage",onStorage);
        root.removeEventListener("pagehide",onHide);document.removeEventListener("visibilitychange",onVisibility);}
    });
  }
  root.AriLifeSession=Object.freeze({open});
})(globalThis);
