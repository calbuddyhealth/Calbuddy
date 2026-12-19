// Owner-verified view of the SAME account organism, not a detached specimen.
(function(){
  "use strict";
  const el=id=>document.getElementById(id),pct=x=>Number.isFinite(x)?Math.round(x*100)+"%":"—";
  let session=null,state=null,dispose=null;
  const interventions=["liveScarcity","liveShift","liveRestore","liveContact","liveExport","liveSync","liveIsolateMetabolism","liveIsolateTransport","liveIsolateSensing","liveIsolateRepair","liveRestoreFunction"];
  function update(s,status){
    state=s;const l=s.live;
    el("liveStatus").textContent=status+" · "+(l.remaining?l.challenge+" · "+l.remaining+" active cycles remaining":"Normal environment");
    for(const [id,value] of [["liveEnergy",s.energy],["liveReserve",l.reserve/window.AriLifeRuntime.RESERVE_MAX],["liveFatigue",l.fatigue],["liveDrive",l.drive],["livePrediction",l.forecastError],["liveMorphology",l.morphology]])el(id).textContent=pct(value);
    for(const [id,value] of [["liveTicks",s.tick],["liveActive",l.activeCycles],["liveUpdates",l.updates],["liveSignals",l.thinkingSignals],["liveThinking",l.thinkingCycles],["liveRest",l.restCycles],["liveExplore",l.forageCycles],["liveDormant",l.dormantCycles],["liveGenerations",l.adaptation.generation],["liveAccepted",l.adaptation.accepted],["liveRejected",l.adaptation.rejected]])el(id).textContent=String(value);
    el("liveAction").textContent=s.lastAction==="explore"?"Foraging sector "+(s.direction+1):s.lastAction==="rest"?"Resting":"Contact";
    el("liveFlow").textContent="Ambient +"+l.lastAmbient.toFixed(3)+" · Harvest +"+l.lastHarvest.toFixed(3)+" · Cost −"+l.lastCost.toFixed(3)+" energy units";
    el("liveGenome").textContent="Body traits: efficiency "+pct(l.traits[0])+" · recovery "+pct(l.traits[1])+" · sensitivity "+pct(l.traits[2])+" · "+l.adaptation.phase+" "+l.adaptation.count+"/24 normal idle cycles";
    const b=l.body,m=window.AriMorphogenesis,f=m.inspect(b);
    el("liveMorphology").textContent=pct(f.delivery);el("liveCells").textContent=f.n;el("liveTissues").textContent=f.tissues+" · largest "+f.largest;el("liveMatter").textContent=b.material.toFixed(2);el("liveBirths").textContent=b.births+" / "+b.losses;el("liveSpecialized").textContent=b.specialized;el("liveGrowthCost").textContent=b.lastEnergy.toFixed(3);
    el("liveCellTypes").textContent=f.counts.slice(1).map((n,i)=>m.names[i+1]+" "+n).join(" · ");
    el("liveNeeds").textContent="Unmet needs: "+b.needs.map((v,i)=>m.names[i+2]+" "+pct(v)).join(" · ");
    el("liveFunctions").textContent="Active function: "+[f.metabolism,f.transport,f.sensing,f.repair].map((v,i)=>m.names[i+2]+" "+pct(v)).join(" · ");
    el("liveIsolation").textContent=b.remaining?m.names[b.isolation]+" function suppressed · "+b.remaining+" cycles left":"All cell functions enabled.";
    const trace=el("liveObservations");trace.replaceChildren();
    for(const [tick,energy,reserve,fatigue,action,env,cognition] of [...l.observations].reverse()){
      const row=document.createElement("tr");
      for(const v of [tick,pct(energy),pct(reserve/window.AriLifeRuntime.RESERVE_MAX),pct(fatigue),action===4?"Rest":"Forage "+(action+1),["Normal","Shift","Scarcity"][env],cognition?"Thinking":"Idle"]){const cell=document.createElement("td");cell.textContent=String(v);row.append(cell);}trace.append(row);
    }
  }
  function lock(){
    session?.close();session=null;dispose?.();dispose=null;state=null;
    for(const id of interventions)el(id).disabled=true;el("liveObservations").replaceChildren();
    el("liveStatus").textContent="Owner verification required.";
  }
  function unlock(id){
    if(!id||session?.id===id)return;lock();
    if(!window.AriLifeSession){el("liveStatus").textContent="Runtime unavailable. Refresh the page.";return;}
    session=window.AriLifeSession.open(id,update);
    dispose=window.AriLifeRenderer.mount(el("liveCanvas"),()=>state,()=>state?.live.lastChoice===4?"idle":"thinking");
    for(const id of interventions)el(id).disabled=false;
  }
  ["liveIsolateMetabolism","liveIsolateTransport","liveIsolateSensing","liveIsolateRepair"].forEach((id,i)=>el(id).addEventListener("click",()=>{if(session&&window.confirm("Temporarily suppress this function in your own Ari for 12 active cycles? Its cells remain intact."))session.isolate(i+2);}));
  el("liveRestoreFunction").addEventListener("click",()=>session?.isolate(0));
  el("liveScarcity").addEventListener("click",()=>{if(session&&window.confirm("Apply scarcity to your own living Ari for 12 active cycles (about 48 seconds on an open page)? The normal environment returns automatically."))session.challenge("scarcity");});
  el("liveShift").addEventListener("click",()=>{if(session&&window.confirm("Change your own Ari's resource locations for 12 active cycles?"))session.challenge("shift");});
  el("liveRestore").addEventListener("click",()=>session?.challenge("stable"));
  el("liveContact").addEventListener("click",()=>{session?.touch();el("liveCanvas").dispatchEvent(new Event("ari-life-pulse"));});
  el("liveSync").addEventListener("click",()=>session?.sync());
  el("liveExport").addEventListener("click",()=>{
    if(!session||!state)return;const payload={exportedAt:Date.now(),runtimeVersion:window.AriLifeRuntime.VERSION,origin:"live-account-organism",state};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="ari-live-organism.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  window.AriLiveLab=Object.freeze({unlock,lock});
})();
