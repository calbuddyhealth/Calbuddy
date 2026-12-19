// Public companion lifecycle. State is scoped to the authenticated account.
// No model request, chat content, or experimental control is used here.
(function (root) {
  "use strict";
  const life = root.AriLife;
  if (!life) return;
  const TABLE = "ari_life_organisms";
  const PREFIX = "arixp.life.v1:";
  let userId = null, state = life.create("preview"), mode = "idle", mounted = false;
  let lastWrite = 0, cloudReady = false, generation = 0, inFlight = false;
  const client = () => root.calbuddySupabase;
  const key = () => PREFIX + userId;
  function readLocal(id) {
    try { return JSON.parse(localStorage.getItem(PREFIX + id) || "null"); } catch { return null; }
  }
  function saveLocal() {
    if (!userId) return;
    try { localStorage.setItem(key(), JSON.stringify(state)); } catch {}
  }

  async function synchronize() {
    if (!userId || !cloudReady || inFlight || !client() || document.hidden || Date.now()-lastWrite < 120000) return;
    const id = userId, epoch = generation, snapshot = {...state};
    inFlight = true; lastWrite = Date.now();
    try {
      const { data, error } = await client().from(TABLE).select("state").eq("user_id",id).maybeSingle();
      if (error || epoch !== generation) return;
      const remote = data?.state;
      if (remote && remote.updatedAt >= snapshot.updatedAt && remote.version === life.VERSION) {
        if (remote.updatedAt >= state.updatedAt) { state = life.catchUp(life.hydrate(remote,id)); saveLocal(); }
        return;
      }
      if (epoch !== generation) return;
      // Never overwrite a newer snapshot on another device. The database also guards ownership with RLS.
      if (remote) {
        await client().from(TABLE).update({state:snapshot}).eq("user_id",id).eq("state->>updatedAt",String(remote.updatedAt));
      } else {
        await client().from(TABLE).upsert({user_id:id,state:snapshot},{onConflict:"user_id",ignoreDuplicates:true});
      }
    } catch {} finally { if (epoch === generation) inFlight=false; }
  }

  async function activate(id) {
    if (!id || id === userId) return;
    const epoch=++generation;
    userId=id; lastWrite=0; inFlight=false; cloudReady=false;
    const local=readLocal(id);
    state = life.catchUp(life.hydrate(local,id));
    try {
      const { data,error } = await client()?.from(TABLE).select("state").eq("user_id",id).maybeSingle() || {};
      if (epoch !== generation || userId !== id) return;
      if (error) return;
      const remote = data?.state;
      if (remote && (!local || remote.updatedAt >= local.updatedAt)) state=life.catchUp(life.hydrate(remote,id));
      cloudReady=true; saveLocal(); void synchronize();
    } catch {}
  }

  function deactivate() {
    generation++; userId=null; cloudReady=false; inFlight=false; state=life.create("preview"); mode="idle";
  }
  function tick() {
    if (!userId || document.hidden) return;
    const now=Date.now();
    if (now-state.updatedAt >= life.STEP_MS*2) state=life.catchUp(state,now);
    else state=life.step(state,{now});
    saveLocal(); void synchronize();
  }
  function setup() {
    if (mounted) return;
    mounted=true;
    for (const id of ["ariHeroCanvas","ariThinkingSequence"]) {
      const canvas=document.getElementById(id);
      root.AriLifeRenderer?.mount(canvas,()=>state,()=>mode);
    }
    const hero=document.getElementById("ariHero");
    hero?.addEventListener("click",()=>{
      if (!userId) return;
      state=life.touch(state);saveLocal();
      document.getElementById("ariHeroCanvas")?.dispatchEvent(new Event("ari-life-pulse"));
      const subtitle=document.getElementById("ariLifeCaption");
      if (subtitle) {subtitle.textContent="Signal received";root.setTimeout(()=>{subtitle.textContent="ARI";},1600);}
    });
    root.setInterval(tick,life.STEP_MS);
    document.addEventListener("visibilitychange",()=>{
      if(document.hidden)saveLocal();else if(userId){state=life.catchUp(state);saveLocal();void synchronize();}
    });
    root.addEventListener("pagehide",saveLocal);
    // Supabase listeners must not await/call auth methods inside the auth callback.
    client()?.auth?.onAuthStateChange?.((event,session)=> {
      if(event==="SIGNED_OUT")deactivate();
      else if(event==="SIGNED_IN" && userId && session?.user?.id !== userId) deactivate();
    });
  }
  root.AriLifeHome=Object.freeze({setup,activate,deactivate,setMode(value){mode=value==="thinking"?"thinking":"idle";}});
})(globalThis);
