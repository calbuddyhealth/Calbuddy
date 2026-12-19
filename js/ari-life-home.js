// Actual homepage organism uses the same persistent runtime and account record as the owner lab.
(function(root){
  "use strict";
  const life=root.AriLifeRuntime;
  if(!life||!root.AriLifeSession)return;
  // Account storage namespace remains arixp.life.v1: (managed by AriLifeSession).
  let session=null,state=life.create("preview"),mode="idle",mounted=false;
  function deactivate(){session?.close();session=null;state=life.create("preview");mode="idle";}
  function activate(id){
    if(!id||session?.id===id)return;
    deactivate();
    session=root.AriLifeSession.open(id,(next)=>{
      state=next;const hero=document.getElementById("ariHero");
      if(hero)hero.setAttribute("aria-label","Interact with Ari. "+(next.lastAction==="rest"?"Resting":"Exploring")+".");
    });
  }
  function setup(){
    if(mounted)return;mounted=true;
    for(const id of ["ariHeroCanvas","ariThinkingSequence"])root.AriLifeRenderer?.mount(document.getElementById(id),()=>state,()=>mode);
    document.getElementById("ariHero")?.addEventListener("click",()=>{
      if(!session)return;session.touch();document.getElementById("ariHeroCanvas")?.dispatchEvent(new Event("ari-life-pulse"));
      const subtitle=document.getElementById("ariLifeCaption");
      if(subtitle){subtitle.textContent="Signal received";root.setTimeout(()=>{subtitle.textContent="ARI";},1600);}
    });
    root.calbuddySupabase?.auth?.onAuthStateChange?.((event,s)=>{
      if(event==="SIGNED_OUT")deactivate();
      else if(event==="SIGNED_IN"&&s?.user?.id&&s.user.id!==session?.id){
        // Supabase auth callback must return before any database request.
        root.setTimeout(()=>activate(s.user.id),0);
      }
    });
  }
  root.AriLifeHome=Object.freeze({setup,activate,deactivate,setMode(value){mode=value==="thinking"?"thinking":"idle";session?.setMode(mode);}});
})(globalThis);
