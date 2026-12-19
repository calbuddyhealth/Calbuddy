(function () {
  "use strict";
  const life = window.AriLife, el = id => document.getElementById(id);
  const endpoint = "/api/ari-owner-intelligence-controls?life_lab=1";
  let ownerVerified=false,sessionId = null, state = life.create("owner-specimen"), handle = null, history = [], dispose, busy = false, config = {};
  const pct = n => n == null ? "—" : Math.round(n*100) + "%";
  function stop() {
    if(handle)clearInterval(handle);
    handle=null;el("lifeLabRunState").textContent="Paused";el("lifeLabStart").disabled=false;el("lifeLabPause").disabled=true;
  }
  function refresh() {
    for(const [id,field] of [["Energy","energy"],["Stability","stability"],["Curiosity","curiosity"],["Error","predictionError"]]){
      el("life"+id).textContent=pct(state[field]);el("life"+id+"Bar").value=state[field];
    }
    el("lifeCycles").textContent=String(state.tick);el("lifeGrowth").textContent=pct(state.growth);
    el("lifeAction").textContent=state.lastAction;el("lifeContacts").textContent=String(state.contacts);
    if(sessionId)try{localStorage.setItem("arixp.owner.life.specimen:"+sessionId,JSON.stringify(state));}catch{}
  }
  function step(){state=life.step(state,{scenario:el("lifeScenario").value});refresh();}
  function start(){if(handle)return;handle=setInterval(step,1000);el("lifeLabRunState").textContent="Running";el("lifeLabStart").disabled=true;el("lifeLabPause").disabled=false;}
  function record(result) {
    history.unshift(result);history=history.slice(0,40);
    try{localStorage.setItem("arixp.owner.life.history:"+sessionId,JSON.stringify(history));}catch{}
    renderHistory();
  }
  function renderHistory(){
    const list=el("lifeHistory");list.replaceChildren();
    for(const item of history){
      const li=document.createElement("li");li.textContent=new Date(item.at).toLocaleString()+" · "+item.scenario+" · "+item.source+" · "+item.seed;list.appendChild(li);
    }
    if(!history.length){const li=document.createElement("li");li.textContent="No experiments recorded.";list.appendChild(li);}
    el("lifeExport").disabled=!history.length;
  }
  function renderResults(rows){
    const root=el("lifeResults");root.replaceChildren();
    for(const t of rows){
      const row=document.createElement("div");row.className="lab-treatment";
      const name=document.createElement("strong");name.textContent=t.label;row.appendChild(name);
      for(const [label,value] of [["Resource yield",t.metrics.reward],["Prediction error",t.metrics.predictionError],["Rest cycles",t.metrics.restFraction]]){
        const field=document.createElement("span"),small=document.createElement("small");small.textContent=label;field.append(small,document.createTextNode(pct(value)));row.appendChild(field);
      }
      root.appendChild(row);
    }
  }
  async function ownerRequest(method,body){
    const {data}=await window.calbuddySupabase.auth.getSession();
    const token=data?.session?.access_token;
    if(!token || data.session.user.id !== sessionId)throw new Error("Owner session expired.");
    const res=await fetch(endpoint,{method,cache:"no-store",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
    const payload=await res.json().catch(()=>({}));
    if(!res.ok||!payload.success)throw new Error(payload.error||"Owner verification failed.");
    return payload;
  }
  function buttonState(){
    el("lifeRunBaseline").disabled=busy;el("lifeRunOpenAI").disabled=busy||!config.openai;
    el("lifeRunToken").disabled=busy||!config.tokenPass;el("lifeRunBoth").disabled=busy||!config.openai||!config.tokenPass;
  }
  async function run(source){
    if(busy||!sessionId)return;
    if(source!=="local"&&!window.confirm("Run this owner-only AI strategy comparison using up to "+(source==="both"?2:1)+" model request(s)?"))return;
    const runOwner=sessionId;busy=true;buttonState();el("lifeExperimentStatus").textContent="Running…";
    const scenario=el("lifeScenario").value,seed=el("lifeSeed").value.trim()||"ari-lab-001",reps=Number(el("lifeReplicates").value);
    try{
      const rows=[{label:"Instinct",...life.suite(seed,scenario,"instinct",reps)},{label:"Adaptive",...life.suite(seed,scenario,"adaptive",reps)}];
      let review=null;
      if(source!=="local"){
        review=await ownerRequest("POST",{scenario,source});
        for(const choice of review.strategies)rows.push({label:choice.provider+" · "+choice.strategy,...life.suite(seed,scenario,choice.strategy,reps)});
      }
      if(!ownerVerified||sessionId!==runOwner)return;
      renderResults(rows);record({at:Date.now(),scenario,seed,source,rows,modelResults:review?.strategies||[]});
      el("lifeExperimentStatus").textContent="Complete. "+rows.length+" treatments × "+reps+" replicates × 120 cycles. Lower prediction error is better.";
    }catch(e){el("lifeExperimentStatus").textContent=e.message||"Experiment failed.";}
    finally{busy=false;buttonState();}
  }
  function lock(message){
    ownerVerified=false;el("labExportAll").disabled=true;el("labExportStatus").hidden=true;
    stop();dispose?.();window.AriGenesisLab?.lock();window.AriLiveLab?.lock();sessionId=null;history=[];el("lifeLabWorkspace").hidden=true;el("lifeLabAccess").textContent=message;
  }
  async function init(){
    try{
      const {data}=await window.calbuddySupabase.auth.getSession();
      sessionId=data?.session?.user?.id;
      if(!sessionId){lock("Sign in with the owner account to enter.");return;}
      const result=await ownerRequest("GET");
      if(!result.ownerOnly){lock("Owner access required.");return;}
      config=result.providers||{};
      try{state=life.hydrate(JSON.parse(localStorage.getItem("arixp.owner.life.specimen:"+sessionId)||"null"),"owner-specimen");history=JSON.parse(localStorage.getItem("arixp.owner.life.history:"+sessionId)||"[]");if(!Array.isArray(history))history=[];}catch{history=[];}
      el("lifeLabAccess").textContent="Owner verified · live interventions affect your own Ari only.";
      el("lifeLabWorkspace").hidden=false;
      window.AriGenesisLab?.unlock(sessionId);
      window.AriLiveLab?.unlock(sessionId);
      dispose=window.AriLifeRenderer.mount(el("lifeLabCanvas"),()=>state,()=>handle?"thinking":"idle");
      el("lifeProviderState").textContent="OpenAI: "+(config.openai?"configured":"not configured")+" · Token Pass: "+(config.tokenPass?"configured":"requires a scoped key and model");
      refresh();renderHistory();buttonState();ownerVerified=true;el("labExportAll").disabled=false;
      window.calbuddySupabase.auth.onAuthStateChange((event,s)=>{if(event==="SIGNED_OUT"||!s||s.user?.id!==sessionId)lock("Owner session ended.");});
    }catch(e){lock(e.message||"Owner access could not be verified.");}
  }
  // Accessible tabs preserve all controls and the running organism; only the visible view changes.
  const tabs=Array.from(document.querySelectorAll(".lab-tabs [role=tab]"));
  function selectTab(tab,focus=false){
    for(const item of tabs){const active=item===tab;item.setAttribute("aria-selected",String(active));item.tabIndex=active?0:-1;el(item.getAttribute("aria-controls")).hidden=!active;}
    window.scrollTo({top:0,behavior:"auto"});if(focus)tab.focus();
  }
  for(const [i,tab] of tabs.entries()){
    tab.addEventListener("click",()=>selectTab(tab));
    tab.addEventListener("keydown",event=>{
      const next=event.key==="ArrowRight"?(i+1)%tabs.length:event.key==="ArrowLeft"?(i+tabs.length-1)%tabs.length:event.key==="Home"?0:event.key==="End"?tabs.length-1:-1;
      if(next>=0){event.preventDefault();selectTab(tabs[next],true);}
    });
  }
  el("labExportAll").addEventListener("click",()=>{
    if(!ownerVerified||!sessionId)return;
    const status=el("labExportStatus");status.hidden=false;
    try{
      const live=window.AriLiveLab.report(),now=Date.now();
      const payload=window.AriLabReport.build({live,controlled:history,genesis:window.AriGenesisLab.results(),legacy:{origin:"isolated-legacy-specimen",state},now});
      const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"})),a=document.createElement("a");
      a.href=url;a.download=window.AriLabReport.filename(now);document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
      status.textContent="Report prepared — "+payload.summary.controlledRuns+" controlled and "+payload.summary.genesisRuns+" Genesis runs included. Attach the JSON file to your chat.";
    }catch(e){status.textContent="Could not prepare report: "+(e.message||"Try again.");}
  });
  el("lifeLabStart").addEventListener("click",start);el("lifeLabPause").addEventListener("click",stop);
  el("lifeLabStep").addEventListener("click",step);
  el("lifeLabStimulus").addEventListener("click",()=>{state=life.touch(state);refresh();el("lifeLabCanvas").dispatchEvent(new Event("ari-life-pulse"));});
  el("lifeLabReset").addEventListener("click",()=>{stop();state=life.create("owner-specimen");refresh();});
  for(const [id,source] of [["Baseline","local"],["OpenAI","openai"],["Token","token_pass"],["Both","both"]])el("lifeRun"+id).addEventListener("click",()=>run(source));
  el("lifeExport").addEventListener("click",()=>{if(!ownerVerified||!sessionId)return;const url=URL.createObjectURL(new Blob([JSON.stringify(history,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="ari-life-experiments.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  window.addEventListener("pagehide",stop);
  init();
})();
