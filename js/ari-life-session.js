// Shared account organism session used by Home and the owner live laboratory.
// RLS isolates the owner's authenticated row; no paid requests.
(function(root){
  "use strict";
  const life=root.AriLifeRuntime,TABLE="ari_life_organisms",PREFIX="arixp.life.v1:";
  function open(id,onChange=()=>{},options={}){
    const key=PREFIX+id,marker=key+":unconfirmed",seed=root.AriLife.seedFor(id);
    let stopped=false,mode="idle",lastWrite=0,inFlight=false,pending=false,handle=null,syncStatus="Local state";
    const client=()=>root.calbuddySupabase;
    function rawLocal(){try{return JSON.parse(localStorage.getItem(key)||"null");}catch{return null;}}
    const valid=raw=>raw?.version===1&&raw.seed===seed&&Number.isFinite(raw.updatedAt);
    let provisional=!valid(rawLocal());
    try{provisional=provisional||localStorage.getItem(marker)==="1";}catch{}
    let state=life.catchUp(life.hydrate(rawLocal(),id));
    function notify(){if(!stopped)onChange(state,syncStatus);}
    function importSnapshot(raw){
      if(!valid(raw)||raw.updatedAt<=state.updatedAt)return false;
      state=life.hydrate(raw,id);return true;
    }
    function save(mergeLocal=true){
      if(stopped)return;
      if(mergeLocal)importSnapshot(rawLocal());
      try{if(provisional)localStorage.setItem(marker,"1");else localStorage.removeItem(marker);localStorage.setItem(key,JSON.stringify(state));}
      catch{syncStatus="Device storage unavailable";}
      notify();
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
        if(provisional){
          provisional=false;
          if(valid(remote)){
            state=life.catchUp(life.hydrate(remote,id));syncStatus="Existing cloud organism restored";save(false);return;
          }
          save();
        }
        const snapshot=state;
        if(remote&&valid(remote)&&remote.updatedAt>snapshot.updatedAt){
          if(importSnapshot(remote))save();
          syncStatus="Cloud state reconciled";notify();return;
        }
        // Conditional update guards against a concurrent write from another device.
        if(remote&&valid(remote)&&remote.updatedAt===snapshot.updatedAt&&remote.live?.v===life.VERSION&&remote.live?.body?.v===1&&remote.live?.body?.mech?.v===1&&remote.live?.body?.org?.v===1&&remote.live?.comm?.v===1&&remote.live?.semi?.v===1){
          syncStatus="Cloud synced";notify();return;
        }
        let result;
        if(remote)result=await client().from(TABLE).update({state:snapshot}).eq("user_id",id).eq("state->>updatedAt",String(remote.updatedAt)).select("user_id");
        else result=await client().from(TABLE).upsert({user_id:id,state:snapshot},{onConflict:"user_id",ignoreDuplicates:true}).select("user_id");
        if(stopped)return;
        if(result.error)throw result.error;
        syncStatus=result.data?.length?"Cloud synced":"Local state · concurrent write; will reconcile";
        notify();
      }catch{if(!stopped){syncStatus="Local state · cloud retry pending";notify();}}
      finally{
        inFlight=false;
        if(pending&&!stopped){pending=false;void sync(true);}
      }
    }
    function tick(){
      if(stopped||document.hidden)return;
      const imported=importSnapshot(rawLocal()),now=Date.now(),elapsed=now-state.live.lastCycleAt;
      if(elapsed<life.STEP_MS){if(imported)notify();return;}
      state=elapsed>=life.STEP_MS*2?life.catchUp(state,now):life.step(state,{now,thinking:mode==="thinking",signalAvailable:options.canSignal?.()!==false});
      save();void sync();
    }
    function onStorage(e){if(!stopped&&e.key===key&&importSnapshot(rawLocal()))notify();}
    function onVisibility(){if(stopped)return;if(document.hidden){state=life.suspendCommunication(state,nextTime());save();}else{importSnapshot(rawLocal());state=life.catchUp(state);save();void sync();}}
    function onHide(){if(!stopped){state=life.suspendCommunication(state,nextTime());save();}}
    root.addEventListener("storage",onStorage);root.addEventListener("pagehide",onHide);
    document.addEventListener("visibilitychange",onVisibility);
    // Same 4-second cadence as before. Only one step per wall-clock interval across same-device tabs.
    handle=root.setInterval(tick,life.STEP_MS);
    save();void sync(true);
    return Object.freeze({
      id,getState:()=>state,getStatus:()=>syncStatus,
      touch(){if(stopped)return;importSnapshot(rawLocal());state=life.touch(state,nextTime());save();void sync();},
      setMode(value){if(stopped)return;const next=value==="thinking"?"thinking":"idle";
        if(next==="thinking"&&mode!=="thinking"){importSnapshot(rawLocal());state=life.thinkingSignal(state,nextTime());save();}
        mode=next;
      },
      suspendSignal(){if(stopped)return;importSnapshot(rawLocal());const next=life.suspendCommunication(state,nextTime());if(next!==state){state=next;save();}},
      signTrial(raw,sector,probe=false){if(stopped||!Number.isInteger(sector)||sector<0||sector>3)return false;importSnapshot(rawLocal());const heard=life.receiveSign(state,raw,probe?2:1,nextTime());if(heard===state)return false;state=life.revealSign(heard,sector,Math.max(heard.updatedAt+1,Date.now()));save();void sync();return true;},
      receiveSign(raw,mode=0){if(stopped)return false;importSnapshot(rawLocal());const next=life.receiveSign(state,raw,mode,nextTime());if(next===state)return false;state=next;save();void sync();return true;},
      revealSign(sector){if(stopped)return false;importSnapshot(rawLocal());const next=life.revealSign(state,sector,nextTime());if(next===state)return false;state=next;save();void sync();return true;},
      respond(kind){if(stopped)return;importSnapshot(rawLocal());state=life.respond(state,kind,nextTime());save();void sync();},
      communicationTrial(on){if(stopped)return;importSnapshot(rawLocal());state=life.communicationTrial(state,on,nextTime());save();void sync(true);},
      challenge(kind){if(stopped)return;importSnapshot(rawLocal());state=life.challenge(state,kind,nextTime());save();void sync(true);},
      isolate(kind){if(stopped)return;importSnapshot(rawLocal());state=life.isolate(state,kind,nextTime());save();void sync(true);},
      sync:()=>sync(true),
      close(){if(stopped)return;importSnapshot(rawLocal());state=life.suspendCommunication(state,nextTime());save();stopped=true;root.clearInterval(handle);root.removeEventListener("storage",onStorage);
        root.removeEventListener("pagehide",onHide);document.removeEventListener("visibilitychange",onVisibility);}
    });
  }
  root.AriLifeSession=Object.freeze({open});
})(globalThis);
