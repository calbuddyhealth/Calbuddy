// Every homepage renders the canonical shared organism; never advances an account specimen.
(function(root){
  "use strict";
  const life=root.AriLifeRuntime,comm=root.AriCommunication;
  if(!life||!comm||!root.AriSharedLifeSession)return;
  let session=null,state=null,mode="idle",mounted=false,audio=null,sound=false,lastSound=-1,signUI=null,priorBodyObservation=null;
  const el=id=>document.getElementById(id);
  const canSignal=()=>{const app=el("ariApp");return !document.hidden&&mode!=="thinking"&&!!app?.classList.contains("welcome-mode")&&!app.classList.contains("ari-keyboard-mode");};
  const renderState=()=>!state||canSignal()||!state.live.comm.w?state:{...state,live:{...state.live,comm:comm.abort(state.live.comm)}};
  function panel(open){
    const p=el("ariInteractPanel"),b=el("ariInteractToggle");if(!p||!b)return;
    p.hidden=!open;b.setAttribute("aria-expanded",String(open));
  }
  function playSignal(sequence,id){
    if(!sound||!audio||audio.state!=="running"||!sequence.length||id===lastSound||!canSignal())return;
    lastSound=id;
    // Quiet, short, original tones; sound requires explicit opt-in in this page session.
    const start=audio.currentTime;
    for(let j=0;j<sequence.length;j++){const frequencies=[[0],[440],[523,523],[330,495],[660,440]][sequence[j]];
    for(let i=0;i<frequencies.length;i++){
      const osc=audio.createOscillator(),gain=audio.createGain(),t=start+j*.85+i*.22;
      osc.type="sine";osc.frequency.value=frequencies[i];gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.035,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+.18);osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.20);
    }}
  }
  function update(next){
    state=next;if(!next){const caption=el("ariLifeCaption");if(caption)caption.textContent="ARI · CONNECTING";return;}const c=next.live.comm,sequence=canSignal()?comm.sequence(c):[],code=sequence[0]||0,pattern=sequence.join(" → "),glyph=sequence.length?root.AriSemiogenesis.display(root.AriSemiogenesis.token("g:"+sequence.join(""))):"",caption=el("ariLifeCaption"),hero=el("ariHero"),toggle=el("ariInteractToggle"),status=el("ariSignalStatus");
    const mood=root.AriUnifiedView?.expression?.(next),readout=el("ariMood");
    if(readout&&mood)readout.textContent=mood.color+" · "+mood.label;
    if(hero)hero.setAttribute("aria-label","Chat with Ari. "+(code?"Signal pattern "+pattern+".":next.live.body.rhythm?.t?.[8]===2?"Spontaneous motor practice.":next.lastAction==="rest"?"Resting.":"Exploring."));
    if(caption)caption.textContent=code?"ARI · SIGNAL "+glyph:next.live.body.rhythm?.t?.[8]===2?"ARI · MOTOR PRACTICE":next.lastAction==="rest"?"ARI · RESTING":"ARI · EXPLORING";
    if(toggle){toggle.textContent=code?"Ari signal "+glyph+" · Interact":"Interact with Ari";toggle.dataset.signaling=String(!!code);}
    if(status){const message=code?"Signal "+glyph+" ("+pattern+") · "+sequence.map(x=>comm.PATTERNS[x]).join(" then "):"Ari is quiet.";if(status.textContent!==message)status.textContent=message;}
    document.querySelectorAll("[data-ari-life-response]").forEach(b=>{b.disabled=Number(b.dataset.ariLifeResponse)>=2&&c.aid===next.tick+1;});
    signUI?.update(next);
    try{playSignal(sequence,c.w?.[5]);}catch{/* audio is optional */}
  }
  function deactivate(){

    session?.close();session=null;priorBodyObservation=null;state=null;mode="idle";panel(false);lastSound=-1;sound=false;signUI?.reset();
    if(audio){try{void audio.close().catch(()=>{});}catch{}audio=null;}
    if(el("ariSoundToggle")){el("ariSoundToggle").textContent="Signal sound off";el("ariSoundToggle").setAttribute("aria-pressed","false");}
    if(el("ariCommunicate"))el("ariCommunicate").hidden=true;update(state);
  }
  function activate(id){
    if(!id||session?.id===id)return;
    deactivate();
    session=root.AriSharedLifeSession.open(id,(next,status)=>{update(next);const e=el("ariSignalStatus");if(e&&status&&status.toLowerCase().includes("signal")&&!status.startsWith("Shared Ari"))e.textContent=status;});
    if(el("ariCommunicate"))el("ariCommunicate").hidden=false;update(session.getState());
  }
  function respond(kind){
    if(!session||!canSignal())return;
    if(!session.respond(kind))return;
    el("ariHeroCanvas")?.dispatchEvent(new Event("ari-life-pulse"));
  }
  function setup(){
    if(mounted)return;mounted=true;
    signUI=root.AriSemiUI?.mount(el("ariSemiExchange"),()=>session,{community:true,available:()=>canSignal()&&!!session?.getState()});
    const form=el("ariFormCanvas"),raw=el("ariHeroCanvas"),button=el("ariFormSwitch");
    let cells=false,dispose=null;
    function mountView(){
      dispose?.();
      if(form&&button&&root.AriForm){
        form.hidden=cells;raw.hidden=!cells;
        button.textContent=cells?"Organism":"3D cells";
        button.setAttribute("aria-pressed",String(cells));
        if(!cells){dispose=root.AriForm.mount(form,renderState,{surface:el("ariHero")});return;}
      }
      if(raw)raw.hidden=false;
      if(root.AriLife3D)dispose=root.AriLife3D.mount(el("ariHeroCanvas"),renderState,{habitat:true,fixed:true,surface:el("ariHero")});else dispose=root.AriLifeRenderer?.mount(el("ariHeroCanvas"),renderState,()=>mode,{habitat:true});
    }
    mountView();
    button?.addEventListener("click",()=>{cells=!cells;mountView();showAge();});
    function showAge(){
      const hint=el("ariOrbitHint");
      if(!hint||document.hidden)return;
      hint.textContent=state?"Tap Ari to chat":"Connecting to shared Ari";
    }
    showAge();
    root.setInterval?.(showAge,1000);
    root.AriLifeRenderer?.mount(el("ariThinkingSequence"),renderState,()=>mode);
    if(root.MutationObserver&&el("ariApp"))new root.MutationObserver(()=>{if(!canSignal()){panel(false);session?.suspendSignal();}update(state);}).observe(el("ariApp"),{attributes:true,attributeFilter:["class"]});
    const hero=el("ariHero");
    const app=el("ariApp");
    function dismissPrompt(){
      if(!app?.classList.contains("welcome-mode")||!app.classList.contains("prompt-open"))return;
      app.classList.remove("prompt-open");
      hero?.focus({preventScroll:true});
    }
    el("closeComposer")?.addEventListener("click",dismissPrompt);
    document.addEventListener?.("keydown",event=>{
      if(event.key==="Escape"&&!event.defaultPrevented&&!el("sideMenu")?.matches('[aria-hidden="false"]'))dismissPrompt();
    });
    let press=null,held=false;
    function cancelPress(){if(press)root.clearTimeout(press.timer);press=null;}
    hero?.addEventListener("pointerdown",e=>{
      cancelPress();held=false;
      if(e.isPrimary===false||e.button!==0||!canSignal()||!state)return;
      press={x:e.clientX,y:e.clientY,timer:root.setTimeout(()=>{
        press=null;
        if(canSignal()&&state){held=true;panel(true);el("ariInteractClose")?.focus({preventScroll:true});}
      },550)};
    });
    hero?.addEventListener("pointermove",e=>{
      if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10){cancelPress();held=true;}
    });
    for(const name of ["pointerup","pointercancel","pointerleave"])hero?.addEventListener(name,cancelPress);
    hero?.addEventListener("contextmenu",e=>{if(held||press)e.preventDefault();});
    el("ariInteractPanel")?.addEventListener("keydown",e=>{
      if(e.key==="Escape"){panel(false);hero?.focus();}
    });
    hero?.addEventListener("click",event=>{
      if(event.detail&&held){held=false;return;}
      if(!el("ariInteractPanel")?.hidden&&el("ariInteractPanel")){panel(false);return;}
      if(event.detail&&!cells&&form&&root.AriUnifiedView?.hitTest?.(form,event)===false)return;
      panel(false);
      respond(1);
      app?.classList.add?.("prompt-open");
      el("ariInput")?.focus({preventScroll:true});
    });
    el("ariInteractToggle")?.addEventListener("click",()=>panel(el("ariInteractPanel")?.hidden));
    el("ariInteractClose")?.addEventListener("click",()=>{panel(false);el("ariInteractToggle")?.focus();});
    document.querySelectorAll("[data-ari-life-response]").forEach(b=>b.addEventListener("click",()=>respond(Number(b.dataset.ariLifeResponse))));
    el("ariSoundToggle")?.addEventListener("click",async()=>{
      if(!session)return;
      if(sound){sound=false;el("ariSoundToggle").textContent="Signal sound off";el("ariSoundToggle").setAttribute("aria-pressed","false");return;}
      const Constructor=root.AudioContext||root.webkitAudioContext;if(!Constructor){el("ariSoundToggle").textContent="Sound unavailable";return;}
      try{if(!audio)audio=new Constructor();await audio.resume();if(!session||audio.state!=="running")return;sound=true;el("ariSoundToggle").textContent="Signal sound on";el("ariSoundToggle").setAttribute("aria-pressed","true");}catch{el("ariSoundToggle").textContent="Sound unavailable";}
    });
    root.calbuddySupabase?.auth?.onAuthStateChange?.((event,s)=>{
      if(event==="SIGNED_OUT")deactivate();
      else if(event==="SIGNED_IN"&&s?.user?.id&&s.user.id!==session?.id){
        // Supabase auth callback must return before any database request.
        root.setTimeout(()=>activate(s.user.id),0);
      }
    });
  }
  function getBodyPerception(accountId){
    const P=root.AriBodyPerception;
    if(!P)return null;
    if(!session||!accountId||session.id!==accountId)return P.unavailable();
    const current=session.getPerceptionState?.();
    if(!current)return P.unavailable();
    try{const snapshot=P.observe(current,priorBodyObservation);if(snapshot.status==="available")priorBodyObservation=snapshot;return snapshot;}catch{return P.unavailable();}
  }
  function recordConversation(accountId,turnId,result,observedTick){
    if(!session||!accountId||session.id!==accountId)return false;
    try{const evidence=life.conversationEvidence(result,observedTick);return evidence?session.recordConversation(evidence,turnId):false;}catch{return false;}
  }
  function getBodyFeedback(accountId){
    if(!session||!accountId||session.id!==accountId)return null;
    const s=session.getPerceptionState?.();if(!s)return null;
    try{return root.AriBodyPerception?.feedback(s)||null;}catch{return null;}
  }
  root.AriLifeHome=Object.freeze({setup,activate,deactivate,getBodyPerception,recordConversation,getBodyFeedback,setMode(value){el("ariHero")?.dispatchEvent?.(new Event("ari-attention"));mode=value==="thinking"?"thinking":"idle";if(mode==="thinking")panel(false);session?.setMode(mode);}});
})(globalThis);
