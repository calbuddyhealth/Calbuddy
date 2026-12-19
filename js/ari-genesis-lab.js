(function(){
  "use strict";
  const el=id=>document.getElementById(id), labels={instinct:"A · Instinct",adaptive:"B · Adaptive memory",neural:"C · Neural learning",evolution:"D · Evolution",cue:"Control · Sensory rule",untrained:"Control · Untrained neural"};
  let owner=null,worker=null,history=[],active=null;
  const pct=n=>Number.isFinite(n)?(n*100).toFixed(1)+"%":"—";
  function save(){if(owner)try{localStorage.setItem("arixp.owner.genesis.v1:"+owner,JSON.stringify(history));}catch{el("genesisStatus").textContent+=" Device storage unavailable; export this result before leaving.";}}
  function stop(message="Experiment cancelled."){
    if(worker){worker.terminate();worker=null;}
    el("genesisRun").disabled=!owner;el("genesisStop").disabled=true;el("genesisProgress").hidden=true;
    if(message)el("genesisStatus").textContent=message;
  }
  function historyUI(){
    const list=el("genesisHistory");list.replaceChildren();
    for(const [i,r] of history.entries()){
      const option=document.createElement("option");
      option.value=String(i);option.textContent=new Date(r.at).toLocaleString()+" · "+r.config.seed+" · "+r.config.scenario;
      list.append(option);
    }
    list.disabled=!history.length;el("genesisExport").disabled=!history.length;
    if(!history.length){const o=document.createElement("option");o.textContent="No saved Genesis runs";list.append(o);}
  }
  function cell(row,value,tag="td"){const t=document.createElement(tag);t.textContent=value;row.append(t);return t;}
  function render(result){
    active=result;
    const target=el("genesisResults"),body=el("genesisTableBody");target.hidden=false;body.replaceChildren();
    for(const row of result.rows){
      const tr=document.createElement("tr");cell(tr,labels[row.kind]||row.kind,"th").scope="row";
      for(const key of ["yield","survival","meanEnergy","stressFraction","restFraction"])cell(tr,pct(row.metrics[key]));
      body.append(tr);
    }
    const chart=el("genesisGenerations");chart.replaceChildren();
    // Training trajectories are descriptive; worlds change between generations, so scores are not a fixed benchmark.
    for(const g of result.generations){
      const row=document.createElement("tr");for(const v of [g.generation,g.neuralTrainingScore.toFixed(3),g.evolutionBest.toFixed(3),g.evolutionMean.toFixed(3)])cell(row,String(v));chart.append(row);
    }
    el("genesisResultMeta").textContent=result.config.replicates+" paired holdout worlds · "+result.config.cycles+" cycles each · "+result.trainingEpisodesPerLearnedTreatment+" training episodes per learned treatment · "+result.config.scenario;
    const picker=el("genesisSpecimen");picker.replaceChildren();
    for(const row of result.rows){const o=document.createElement("option");o.value=row.kind;o.textContent=labels[row.kind]||row.kind;picker.append(o);}
    picker.value="neural";renderTrace();
  }
  function renderTrace(){
    if(!active)return;
    const row=active.rows.find(t=>t.kind===el("genesisSpecimen").value);
    if(!row)return;
    const trace=row.trials[0].trajectory||[], bars=el("genesisTrace"),slider=el("genesisCycle");
    slider.max=Math.max(1,trace.length);slider.value=Math.min(Number(slider.value)||1,trace.length);
    bars.replaceChildren();
    const data=row.metrics.actions;
    for(const [i,name] of active.actionNames.entries()){
      const div=document.createElement("div"),label=document.createElement("span"),bar=document.createElement("progress"),val=document.createElement("span");
      label.textContent=name;bar.max=1;bar.value=data[i];val.textContent=pct(data[i]);div.append(label,bar,val);bars.append(div);
    }
    drawCycle();
  }
  function drawCycle(){
    if(!active)return;
    const row=active.rows.find(t=>t.kind===el("genesisSpecimen").value),trace=row?.trials[0]?.trajectory;
    if(!trace?.length)return;
    const index=Math.max(0,Math.min(trace.length-1,Number(el("genesisCycle").value)-1)),step=trace[index];
    el("genesisCycleLabel").textContent="Cycle "+step.cycle+" / "+trace.length;
    el("genesisCycleDetails").textContent="Action: "+active.actionNames[step.action]+" · Energy "+pct(step.energy)+" · Resource "+pct(step.resource);
    const canvas=el("genesisEnergyPlot"),ctx=canvas.getContext("2d");if(!ctx)return;
    const w=canvas.width,h=canvas.height,p=22;ctx.clearRect(0,0,w,h);ctx.strokeStyle="#263d60";ctx.lineWidth=1;
    for(const y of [0,.5,1]){const py=p+(1-y)*(h-2*p);ctx.beginPath();ctx.moveTo(p,py);ctx.lineTo(w-p,py);ctx.stroke();}
    const px=i=>p+i/Math.max(1,active.config.cycles-1)*(w-2*p),py=v=>p+(1-v)*(h-2*p);
    ctx.strokeStyle="#5ee1ec";ctx.lineWidth=2.5;ctx.beginPath();trace.forEach((v,i)=>i?ctx.lineTo(px(i),py(v.energy)):ctx.moveTo(px(i),py(v.energy)));ctx.stroke();
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(px(index),py(step.energy),4,0,Math.PI*2);ctx.fill();
  }
  function run(){
    if(!owner||worker)return;
    const config={seed:el("genesisSeed").value,scenario:el("genesisScenario").value,generations:Number(el("genesisGenerationCount").value),population:Number(el("genesisPopulation").value),replicates:Number(el("genesisReplicates").value)};
    try{worker=new Worker("js/ari-genesis-worker.js?v=1.0.0");}
    catch{stop("Local training could not start on this browser.");return;}
    const current=worker,session=owner;
    el("genesisRun").disabled=true;el("genesisStop").disabled=false;el("genesisProgress").hidden=false;el("genesisProgress").max=config.generations;el("genesisProgress").value=0;
    el("genesisStatus").textContent="Training locally…";
    current.onmessage=e=>{
      if(current!==worker||!owner||owner!==session)return;
      const p=e.data;
      if(p.type==="progress"){el("genesisProgress").value=p.generation;el("genesisStatus").textContent="Training generation "+p.generation+" of "+p.total+"…";}
      if(p.type==="error")stop(p.message||"Training failed.");
      if(p.type==="result"){
        const result={...p.result,at:Date.now()};history.unshift(result);history=history.slice(0,12);
        stop("Complete. Holdout results below. No AI tokens used.");save();historyUI();render(result);
      }
    };
    current.onerror=()=>{if(current===worker)stop("Training worker failed. Try again or use a supported browser.");};
    current.postMessage({type:"run",config});
  }
  function unlock(id){
    if(!id||owner===id)return;owner=id;
    try{const raw=JSON.parse(localStorage.getItem("arixp.owner.genesis.v1:"+id)||"[]");history=Array.isArray(raw)?raw.filter(x=>x?.version===1&&Array.isArray(x.rows)&&x.config).slice(0,12):[];}catch{history=[];}
    historyUI();el("genesisRun").disabled=false;if(history.length)render(history[0]);
  }
  function lock(){
    owner=null;stop("");history=[];active=null;el("genesisResults").hidden=true;el("genesisTableBody").replaceChildren();el("genesisGenerations").replaceChildren();
    el("genesisHistory").replaceChildren();el("genesisExport").disabled=true;el("genesisStatus").textContent="";
  }
  el("genesisRun").addEventListener("click",run);
  el("genesisStop").addEventListener("click",()=>stop());
  el("genesisHistory").addEventListener("change",()=>{if(owner){const r=history[Number(el("genesisHistory").value)];if(r)render(r);}});
  el("genesisSpecimen").addEventListener("change",renderTrace);el("genesisCycle").addEventListener("input",drawCycle);
  el("genesisExport").addEventListener("click",()=>{
    if(!owner||!history.length)return;const url=URL.createObjectURL(new Blob([JSON.stringify(history,null,2)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="ari-genesis-experiments.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  window.addEventListener("pagehide",()=>{if(worker)stop("Training stopped when leaving the lab.");});
  window.AriGenesisLab=Object.freeze({unlock,lock,results:()=>owner?history:[]});
})();
