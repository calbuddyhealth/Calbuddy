// Owner-verified view of the SAME account organism, not a detached specimen.
(function(){
  "use strict";
  const el=id=>document.getElementById(id),pct=x=>Number.isFinite(x)?Math.round(x*100)+"%":"—";
  let session=null,state=null,dispose=null;
  const signUI=window.AriSemiUI?.mount(el("liveSemiExchange"),()=>session,{owner:true});
  const interventions=["liveScarcity","liveShift","liveRestore","liveContact","liveExport","liveSync","liveIsolateMetabolism","liveIsolateTransport","liveIsolateSensing","liveIsolateRepair","liveRestoreFunction","liveCommContact","liveCommResources","liveCommRecovery","liveCommCue","liveCommTrial","liveCommStopTrial"];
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
    el("liveContacts").textContent=f.contacts;el("livePressure").textContent=pct(f.pressure);el("liveMatrix").textContent=pct(f.matrix);el("liveMovement").textContent=f.movement.toFixed(3)+" cell units";
    el("liveCellTypes").textContent=f.counts.slice(1).map((n,i)=>m.names[i+1]+" "+n).join(" · ");
    el("liveNeeds").textContent="Unmet needs: "+b.needs.map((v,i)=>m.names[i+2]+" "+pct(v)).join(" · ");
    el("liveFunctions").textContent="Active function: "+[f.metabolism,f.transport,f.sensing,f.repair].map((v,i)=>m.names[i+2]+" "+pct(v)).join(" · ");
    el("liveIsolation").textContent=b.remaining?m.names[b.isolation]+" function suppressed · "+b.remaining+" cycles left":"All cell functions enabled.";
    const c=l.comm,cm=window.AriCommunication,code=cm.visible(c),w=c.w;
    el("liveCommAction").textContent=w?(code?cm.sequence(c).map(x=>cm.PATTERNS[x]).join(" → "):w[0]?"Muted pattern":"Silence window"):"Quiet";
    const totals=c.stats.slice(1).reduce((a,x)=>a.map((v,i)=>v+x[i]),[0,0,0]);
    el("liveCommCount").textContent=totals[0];el("liveCommHelpful").textContent=totals[2];el("liveCommAborted").textContent=c.aborted;
    const needs=cm.needs(s),ctx=needs.indexOf(Math.max(...needs));
    el("liveCommValues").textContent="Current need: "+cm.NEEDS[ctx]+" · Learned reward estimates: "+c.q.slice(ctx*5,ctx*5+5).map((v,i)=>cm.PATTERNS[i]+" "+v.toFixed(3)).join(" · ");
    el("liveCommControl").textContent=(c.trial?c.trial+" active cycles left · ":"No active trial · ")+c.control.map((x,i)=>(i?"Visible":"Muted")+": "+x[1]+"/"+x[0]+" responses, "+x[2]+" helpful").join(" · ");
    ["liveCommResources","liveCommRecovery","liveCommCue"].forEach(id=>el(id).disabled=c.aid===s.tick+1);
    const rows=(id,values)=>{const target=el(id);target.replaceChildren();for(const cells of values){const row=document.createElement("tr");for(const value of cells){const cell=document.createElement("td");cell.textContent=String(value);row.append(cell);}target.append(row);}};
    rows("liveCommStats",c.stats.map((x,i)=>[cm.PATTERNS[i],...x]));
    rows("liveCommTrace",[...c.trace].reverse().map(([tick,a,need,v,res,delta,reward,trial,second=0])=>[tick,cm.PATTERNS[a]+(second?" → "+cm.PATTERNS[second]:""),cm.NEEDS[need],a?(v?"Visible":"Muted"):"Quiet",cm.RESPONSES[res],delta.toFixed(3),reward.toFixed(3)]));
    const sm=window.AriSemiogenesis,ss=l.semi,lexicon=sm.inspect(ss),combos=cm.combinations(c),metrics=ss.m;
    signUI?.update(s);
    el("liveSemiSlots").textContent=lexicon.length+"/"+sm.MAX;el("liveSemiEvents").textContent=metrics[3]+"/"+metrics[2]+" · "+metrics[1]+" observed";el("liveSemiTeaching").textContent=metrics[4];el("liveSemiProbe").textContent=metrics[6]+"/"+metrics[5]+" · "+metrics[7]+" abstained";el("liveSemiRandom").textContent=metrics[8]+"/"+metrics[5];el("liveSemiCombos").textContent=combos.filter(x=>x.second).reduce((sum,x)=>sum+x.count,0);
    el("liveSemiHint").textContent=ss.h?"Learned cue biases foraging toward "+sm.SECTORS[ss.h[0]]+" · "+ss.h[1]+" cycles · "+ss.h[2]+"% learned confidence":"No active learned field cue. Ari chooses its own actions.";
    rows("liveSemiLexicon",lexicon.map(x=>[x.sign,x.event.guess<0?"Uncertain":sm.EVENTS[x.event.guess],x.event.confidence+"% · "+x.event.n+" observations",x.sector.guess<0?"Uncertain":sm.SECTORS[x.sector.guess],x.sector.confidence+"% · "+x.sector.n+" observations"]));
    rows("liveSemiCombinationTable",combos.sort((a,b)=>b.count-a.count).map(x=>[cm.NEEDS[x.need],cm.PATTERNS[x.first]+(x.second?" → "+cm.PATTERNS[x.second]:""),x.count,x.value.toFixed(2)]));
    const trace=el("liveObservations");trace.replaceChildren();
    for(const [tick,energy,reserve,fatigue,action,env,cognition] of [...l.observations].reverse()){
      const row=document.createElement("tr");
      for(const v of [tick,pct(energy),pct(reserve/window.AriLifeRuntime.RESERVE_MAX),pct(fatigue),action===4?"Rest":"Forage "+(action+1),["Normal","Shift","Scarcity"][env],cognition?"Thinking":"Idle"]){const cell=document.createElement("td");cell.textContent=String(v);row.append(cell);}trace.append(row);
    }
  }
  function lock(){
    session?.close();session=null;dispose?.();dispose=null;state=null;
    for(const id of interventions)el(id).disabled=true;el("liveObservations").replaceChildren();el("liveCommStats").replaceChildren();el("liveCommTrace").replaceChildren();el("liveSemiLexicon").replaceChildren();el("liveSemiCombinationTable").replaceChildren();signUI?.reset();
    el("liveStatus").textContent="Owner verification required.";
  }
  function unlock(id){
    if(!id||session?.id===id)return;lock();
    if(!window.AriLifeSession){el("liveStatus").textContent="Runtime unavailable. Refresh the page.";return;}
    session=window.AriLifeSession.open(id,update);
    dispose=window.AriLifeRenderer.mount(el("liveCanvas"),()=>state,()=>state?.live.lastChoice===4?"idle":"thinking");
    for(const id of interventions)el(id).disabled=false;update(session.getState(),session.getStatus());
  }
  ["liveIsolateMetabolism","liveIsolateTransport","liveIsolateSensing","liveIsolateRepair"].forEach((id,i)=>el(id).addEventListener("click",()=>{if(session&&window.confirm("Temporarily suppress this function in your own Ari for 12 active cycles? Its cells remain intact."))session.isolate(i+2);}));
  el("liveRestoreFunction").addEventListener("click",()=>session?.isolate(0));
  ["liveCommContact","liveCommResources","liveCommRecovery","liveCommCue"].forEach((id,i)=>el(id).addEventListener("click",()=>session?.respond(i+1)));
  el("liveCommTrial").addEventListener("click",()=>session?.communicationTrial(true));
  el("liveCommStopTrial").addEventListener("click",()=>session?.communicationTrial(false));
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
