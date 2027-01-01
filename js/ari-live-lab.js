// Owner-verified full view of the one shared organism, not a detached specimen.
(function(){
  "use strict";
  const el=id=>document.getElementById(id),pct=x=>Number.isFinite(x)?Math.round(x*100)+"%":"—";
  let session=null,state=null,dispose=null,probeHistory=[],reviewArmed=false,reviewBusy=false,reviewController=null,backgroundBusy=false,improvementBusy=false,habitatView=false;
  const cellView=window.AriUnifiedView?.mount(()=>session&&state);
  const researchView=window.AriResearchView?.mount(()=>session&&state);
  const anatomyView=window.AriAnatomyView?.mount(()=>session&&state);
  const crawlView=window.AriCrawlView?.mount(()=>session&&state);
  const signUI=window.AriSemiUI?.mount(el("liveSemiExchange"),()=>session,{owner:true,available:()=>session?.clockStats().speed===1});
  const interventions=["liveEconomicsProbe","liveRegulationProbe","liveDevelopmentMemoryProbe","liveDifferentiationProbe","liveRemodelProbe","liveCorridorProbe","liveJointProbe","liveIntrinsicProbe","liveBiomechProbe","liveSelectionProbe","livePhysicsProbe","liveLocomotionProbe","liveHabitatView","liveClockSpeed","liveHabitatToggle","liveCapacity","liveScarcity","liveShift","liveRestore","liveContact","liveExport","liveSync","liveIsolateMetabolism","liveIsolateTransport","liveIsolateSensing","liveIsolateRepair","liveIsolateSupport","liveIsolateMuscle","liveOrganProbe","liveImprovementProbe","liveRestoreFunction","liveCommContact","liveCommResources","liveCommRecovery","liveCommCue","liveCommTrial","liveCommStopTrial"];
  function drawHabitat(f,habitat){
    const c=el("liveHabitat"),ctx=c.getContext("2d");if(!ctx)return;
    const W=c.width,H=c.height,S=(H-26)/16,x=v=>W/2+v*S,y=v=>H/2+v*S,O=window.AriOrganogenesis;
    ctx.clearRect(0,0,W,H);ctx.fillStyle="#0b1729";ctx.fillRect(0,0,W,H);
    ctx.strokeStyle="#315575";ctx.lineWidth=1;ctx.strokeRect(x(-8),y(-8),S*16,S*16);
    ctx.strokeStyle="#20364c";for(let i=-6;i<=6;i+=2){ctx.beginPath();ctx.moveTo(x(i),y(-8));ctx.lineTo(x(i),y(8));ctx.moveTo(x(-8),y(i));ctx.lineTo(x(8),y(i));ctx.stroke();}
    O.patches.forEach(([a,b],i)=>{ctx.beginPath();ctx.arc(x(a),y(b),S*1.2,0,Math.PI*2);const pressure=habitat?.patchPressure[i]||0;ctx.fillStyle=pressure>.45?"#865536":pressure>.15?"#276a73":"#1e8f69";ctx.fill();ctx.strokeStyle=pressure>.45?"#f9ba74":pressure>.15?"#80dbe1":"#6fe1a9";ctx.stroke();ctx.fillStyle="#e4fff0";ctx.font="11px sans-serif";ctx.textAlign="center";ctx.fillText(String(i+1),x(a),y(b)+4);});
    O.obstacles.forEach(([a,b,r])=>{ctx.beginPath();ctx.arc(x(a),y(b),S*r,0,Math.PI*2);ctx.fillStyle="#53637a";ctx.fill();});
    ctx.beginPath();ctx.arc(x(f.x),y(f.y),5,0,Math.PI*2);ctx.fillStyle="#6de9f6";ctx.fill();ctx.strokeStyle="#e1fbff";ctx.lineWidth=1.5;ctx.stroke();
  }
  function update(s,status){
    const gait=s?.live?.gait51;
    if(s?.live?.body.unified===2&&!cells&&el("formHint")){
      el("formHint").textContent=muscles?"Muscle cells in pink · Brighter with activation":"Live skin · Drag to rotate";
      el("liveOrbitReset").hidden=false;
    }
    if(el("sharedGaitStatus"))el("sharedGaitStatus").textContent=gait?.v===51
      ?(s.live.body.tank?"R66 · Aquarium exploration · ":s.live.body.digits?"R62 · Coordinated digits · ":s.live.body.water?"R60 · Freshwater · ":s.live.body.gills?"R59 · Gill ventilation · ":s.live.body.face?"R58 · Sight and feeding · ":s.live.body.axolotl===57?"R57 · Axolotl · ":s.live.body.skinRelease===55?"R56 · Continuous surface · ":s.live.body.unified===2?"R54 · Unified body · ":"R51 · ")+gait.uses+" evolved strides accepted · Last cycle "+(gait.last?"used evolved timing":"used the original controller")
      :"Awaiting the first shared R51 cycle.";
    if(!s){el("liveStatus").textContent=status;return;}state=s;crawlView?.ready();anatomyView?.ready();researchView?.ready();for(const id of interventions)if(el(id))el(id).disabled=["liveImprovementProbe","liveOrganProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"].includes(id)&&improvementBusy;const l=s.live,clock=session?.clockStats(),boost=clock?.speed>1;
    if(clock){
      if(el("ariRate")){
        el("ariRate").textContent=clock.elapsedMs>0?(60*clock.cyclesPerSecond).toFixed(1)+" cycles/min":"Measuring pace…";
        el("ariTick").textContent="Tick "+s.tick.toLocaleString();
      }
      el("liveClockSpeed").value=String(clock.speed);el("liveClockRate").textContent=clock.elapsedMs?clock.cyclesPerSecond.toFixed(2):"—";el("liveClockActual").textContent=clock.elapsedMs?clock.achievedMultiplier.toFixed(1)+"×":"—";el("liveClockCycles").textContent=String(clock.cycles);el("liveClockAge").textContent=(clock.biologicalAgeSeconds/3600).toFixed(2)+" h";
      const batch=clock.lastBatch,detail=batch?" · Last batch "+batch.meanCycleMs+" ms/cycle, "+(batch.computeMs/1000).toFixed(2)+"s compute.":"",message=boost?(clock.speed===100?"Maximum sustainable":"Economy boost")+" · "+Math.ceil(Math.max(0,300000-clock.elapsedMs)/1000)+"s left"+detail+" · "+(clock.computeMs/1000).toFixed(1)+"s measured compute this run.":clock.reason?"Normal clock · Last boost: "+clock.reason+detail+" · Results saved in report.":"Standard requests one cycle every four seconds while visible.";
      if(el("liveClockStatus").textContent!==message)el("liveClockStatus").textContent=message;
      el("liveReviewToggle").disabled=boost;el("liveCommTrial").disabled=boost;el("liveCommStopTrial").disabled=boost;el("liveCommContact").disabled=boost;
    }
    const bg=session?.backgroundStatus();
    el("liveBackgroundToggle").disabled=backgroundBusy||!bg;
    el("liveBackgroundToggle").textContent=bg?.enabled?"Pause offline development":"Enable offline development";
    el("liveBackgroundStatus").textContent=bg?(bg.enabled?"Enabled":"Paused")+" · "+Number(bg.total_cycles||0).toLocaleString()+" completed offline cycles"+(bg.last_success_at?" · Last: "+new Date(bg.last_success_at).toLocaleString():" · Awaiting first completed cycle")+(bg.last_result==="failed"?" · Last attempt failed":bg.last_result==="reserved"?" · Cycle in progress":""):"Offline clock status unavailable";
    el("liveBackgroundBudget").textContent=bg?"Reserved today: "+(bg.utc_day===new Date().toISOString().slice(0,10)?bg.day_attempts:0)+"/288 · This UTC month: "+(bg.utc_month?.slice(0,7)===new Date().toISOString().slice(0,7)?bg.month_attempts:0)+"/9000":"";
    el("liveStatus").textContent=status+" · "+(l.remaining?l.challenge+" · "+l.remaining+" active cycles remaining":(l.hab?.enabled?"Adaptive habitat":"Normal environment"));
    for(const [id,value] of [["liveEnergy",s.energy],["liveReserve",l.reserve/window.AriLifeRuntime.RESERVE_MAX],["liveFatigue",l.fatigue],["liveDrive",l.drive],["livePrediction",l.forecastError],["liveMorphology",l.morphology]])el(id).textContent=pct(value);
    for(const [id,value] of [["liveTicks",s.tick],["liveActive",l.activeCycles],["liveUpdates",l.updates],["liveSignals",l.thinkingSignals],["liveThinking",l.thinkingCycles],["liveRest",l.restCycles],["liveExplore",l.forageCycles],["liveDormant",l.dormantCycles],["liveGenerations",l.adaptation.generation],["liveAccepted",l.adaptation.accepted],["liveRejected",l.adaptation.rejected]])el(id).textContent=String(value);
    el("liveAction").textContent=l.body.rhythm?.t?.[8]===2?"Spontaneous motor practice":s.lastAction==="explore"?"Foraging sector "+(s.direction+1):s.lastAction==="rest"?"Resting":"Contact";
    const learning=window.AriLifeRuntime.learningStatus?.(s);
    if(learning&&el("liveStrategy"))el("liveStrategy").textContent=learning.sectors.map(row=>
      "Sector "+row.sector+" · "+row.strategy+" ("+row.samples+" samples, "+row.switches+" switches)").join("  |  ");
    const met=window.AriLifeRuntime.metabolicStatus(s);
    el("liveMetabolic").textContent=met.enabled?met.mode+" · Activity "+pct(met.activity)+" · "+met.needRegime+" need · "+met.cycles.toLocaleString()+" learned cycles · "+met.recoveries+" recoveries from critical energy · Last net "+(met.lastNetEnergy>=0?"+":"")+met.lastNetEnergy.toFixed(4)+" · Unmet energy "+met.lastUnmetDemand.toFixed(4):"Immature body · regulatory learning begins at 100 cells.";
    const circ=window.AriMorphogenesis.inspect(l.body).circulation;
    el("liveCirculation").textContent=circ.candidateGroups+" candidate pumping tissues · "+circ.activeGroups+" pulsing groups · "+circ.perfusedCarriers+" connected carriers last cycle · "+circ.pulseCycles.toLocaleString()+" lifetime pulse cycles · Nutrient flux "+circ.nutrientFlux.toFixed(3)+" · Underfed delivery "+circ.underfedDelivery.toFixed(3)+" · Waste flux "+circ.wasteFlux.toFixed(3)+" · Pump cost "+circ.cost.toFixed(4)+" energy units.";
    const end=window.AriMorphogenesis.inspect(l.body).endocrine;
    if(el("liveEndocrine"))el("liveEndocrine").textContent=end.labels.map((label,i)=>label+": "+end.specialists[i]+" competent cells / "+end.groups[i]+" candidate groups / "+end.activeGroups[i]+" emitting").join(" · ")+" · "+end.respondingCells+" responding cells · "+end.developmentResponses+" growth responses · "+end.signalingCycles.toLocaleString()+" signaling cycles · Cost "+end.cost.toFixed(4)+" · Maintenance saved "+end.energySaved.toFixed(4)+" · Extra waste cleared "+end.additionalClearance.toFixed(3)+".";
    const liver=window.AriMorphogenesis.inspect(l.body).hepatic;
    if(el("liveHepatic"))el("liveHepatic").textContent=liver.competentCells+" competent cells · "+liver.candidateGroups+" candidate groups / "+liver.activeGroups+" active · "+liver.storageCells+" storage cells · Reserve "+liver.reserveStock.toFixed(3)+" local stock units · Stored "+liver.stored.toFixed(3)+" / Released "+liver.released.toFixed(3)+" last cycle · Waste processed "+liver.wasteProcessed.toFixed(3)+" · Stock spent "+liver.processingStockUsed.toFixed(3)+" · Energy cost "+liver.cost.toFixed(4)+" · "+liver.activeCycles.toLocaleString()+" functional cycles.";
    const connective=window.AriMorphogenesis.inspect(l.body).connective;
    if(el("liveConnective"))el("liveConnective").textContent=connective.labels.map((name,i)=>name+": "+connective.links[i]+" reinforced / "+connective.candidateLinks[i]+" eligible contacts · "+connective.competent[i]+" competent cells · "+pct(connective.meanStrain[i])+" local strain").join(" · ")+" · "+connective.deposited+" deposits / "+connective.shed+" remodeled units last cycle · Matter "+connective.matterUsed.toFixed(4)+" · Energy "+connective.cost.toFixed(4)+" · "+connective.activeCycles+" functional cycles.";
    const skin=window.AriMorphogenesis.inspect(l.body).skin;
    if(el("liveDigits")){
      const d=l.body.digits;
      el("liveDigits").textContent=d?d.filter(v=>v>=64).length+" of 18 digits connected · "+d.filter(v=>v%64).length+" contracting":"Waiting for digit signals.";
    }
    if(el("liveWater")){
      const w=l.body.water;
      el("liveWater").textContent=w?["Resting","Walking on bed","Swimming"][w[5]]+" · Water O₂ "+pct(w[0])+" · Body O₂ "+pct(w[1])+" · Absorbed "+w[7].toFixed(4)+" · Used "+w[8].toFixed(4)+" last cycle":"Waiting for water readings.";
    }
    if(el("liveGills")){
      const g=l.body.gills;
      el("liveGills").textContent=g?g.slice(4).filter(x=>x>0).length+" of 6 gills active · Pump effort "+pct(g[1])+" · Waste cleared "+g[2].toFixed(4)+" · Energy used "+g[3].toFixed(4)+" last cycle":"Waiting for live ventilation.";
    }
    if(el("liveFace")){
      const face=l.body.face;
      el("liveFace").textContent=face?"Gaze · "+(face[0]===4?"no visible food":"patch "+(face[0]+1))+" · Jaw "+pct(face[5])+" open · Last bite "+face[6].toFixed(4)+" energy":"Waiting for the next active cycle.";
    }
    if(el("liveSkin"))el("liveSkin").textContent=skin.coatedCells+" coated / "+skin.surfaceCells+" exposed cells · "+skin.largestGroup+" in largest patch · "+skin.competentCells+" competent · "+skin.junctions+" contacting junctions · "+pct(skin.coverage)+" exposure coverage · "+pct(skin.meanIntegrity)+" mean integrity · "+skin.woundedCells+" damaged · "+skin.repaired+" repaired last cycle · Permeability "+pct(skin.meanPermeability)+" nutrient / "+pct(skin.meanWastePermeability)+" waste · Wear prevented "+skin.wearPrevented.toFixed(4)+" · Matter "+skin.matterUsed.toFixed(4)+" · Energy "+skin.cost.toFixed(4)+".";
    const rec=window.AriMorphogenesis.inspect(l.body).receptors;
    if(el("liveReceptors"))el("liveReceptors").textContent=["Chemical","Touch","Proprioception","Interoception"].map((name,i)=>name+" "+rec.competent[i]+" / "+rec.routed[i]+" routed").join(" · ")+" · "+rec.connectedCenters+" connected centers · "+rec.calibratedCells+" calibrated cells · "+rec.changedChoices+" changed choices · Cue error "+rec.lastCueError.toFixed(3)+" vs "+rec.lastBaselineError.toFixed(3)+" legacy · Cost "+rec.cost.toFixed(4)+".";
    const imm=window.AriMorphogenesis.inspect(l.body).immune;
    if(el("liveImmune"))el("liveImmune").textContent=imm.repairSpecialists+" repair / "+imm.carrierSpecialists+" carrier specialists · "+imm.memoryCells+" memory cells · "+imm.candidateGroups+" candidate / "+imm.activeGroups+" active lymphatic groups · "+imm.helpedCells+" helped cells · "+imm.stabilizedCells+" acute threshold recoveries · "+imm.relayCells+" carrier relays · Waste processed "+imm.wasteProcessed.toFixed(3)+" · Nutrient delivered "+imm.nutrientDelivered.toFixed(3)+" · Cost "+imm.cost.toFixed(4)+" · "+imm.activeCycles+" functional cycles.";
    const rhythm=window.AriMorphogenesis.inspect(l.body).rhythm;
    if(el("liveRhythm"))el("liveRhythm").textContent=rhythm.competentCells+" competent / "+rhythm.activeOscillators+" pulsing cells · "+rhythm.rhythmGroups+" contact groups · "+rhythm.motorRecipients+" muscles · "+rhythm.distinctRates+" distinct rates · "+rhythm.spontaneousCycles+" physical practice cycles · "+rhythm.learningUpdates+" updates · "+rhythm.rateUpdates+" accepted rate changes · Last deformation "+rhythm.lastDeformation.toFixed(3)+" · Displacement "+rhythm.lastDisplacement.toFixed(3)+" · Drive "+pct(rhythm.explorationDrive)+" · Cost "+rhythm.cost.toFixed(4)+".";
    if(el("liveLocomotor")){const a=window.AriMorphogenesis.inspect(l.body).locomotor;el("liveLocomotor").textContent=a?a.competentCells+" competent cells · "+a.anchorCells+" gripping / "+a.releasedCells+" releasing · "+a.workingMuscles+" integrated active muscles · "+a.activeCycles+" functional cycles · "+a.acceptedStrategies+" accepted grip strategies · Displacement "+a.displacement.toFixed(4)+" · Goal progress "+a.goalProgress.toFixed(4)+" · Work "+a.allocatedWork.toFixed(4)+" / "+a.originalWork.toFixed(4)+" prior allocation.":"Awaiting supplied muscle–support contacts and motor activity.";}
    if(el("livePhysicsStatus")){const e=window.AriMorphogenesis.inspect(l.body).locomotor?.environment;el("livePhysicsStatus").textContent=e?e.sampleCycles+" contact samples · "+e.reactionCycles+" force-reaction cycles · "+e.acceptedPhysicalTransitions+" accepted movement changes · Traction "+e.meanTraction.toFixed(3)+" · Support "+e.meanSupport.toFixed(3):"Awaiting eligible environmental interaction. Porous substrate reference; not a solid floor.";}
    if(el("liveBiomechStatus")){const q=window.AriMorphogenesis.inspect(l.body).locomotor?.biomechanics;el("liveBiomechStatus").textContent=q&&q.cycles?q.cycles+" learning cycles · "+q.rehearsalAccepted+"/"+q.rehearsalProposals+" accepted local rehearsals · "+q.carryApplications+" residual carry applications · "+q.physicalTransitions+" committed physical transitions. Rehearsal is not travel.":"Awaiting eligible local biomechanical practice.";}
    if(el("liveSelectionStatus")){const q=window.AriMorphogenesis.inspect(l.body).locomotor?.selection;el("liveSelectionStatus").textContent=q?q.cycles+" eligible learning cycles · "+q.participatingSamples+" local force samples · "+q.physicalTransitions+" accepted physical moves · "+q.positiveOpportunityCycles+" improved resource-opportunity cycles.":"Awaiting eligible resource-seeking motor activity.";}
    const cb=window.AriMorphogenesis.inspect(l.body).cerebellum;
    if(el("liveCerebellum"))el("liveCerebellum").textContent=cb.competentCells+" competent / "+cb.learnedCells+" experienced cells · "+cb.activeCenters+" active / "+cb.candidateCenters+" candidate centers · "+cb.motorRecipients+" routed muscles · "+cb.measuredCycles+" measured movement cycles · Prediction error "+cb.predictionError.toFixed(3)+" · Actual progress "+cb.lastProgress.toFixed(3)+" · Failed movement "+cb.lastFailedMovement.toFixed(3)+" · "+cb.lifetimeUpdates+" learning updates · Cost "+cb.cost.toFixed(4)+".";
    const cns=window.AriMorphogenesis.inspect(l.body).cns;
    if(el("liveCNS"))el("liveCNS").textContent=cns.competentCells+" competent sensory cells · "+cns.candidateCenters+" candidate / "+cns.activeCenters+" active centers · "+cns.reachedCells+" reached cells ("+Math.round(cns.coverage*100)+"%) · "+cns.changedCellActions+" changed decisions · "+cns.motorRecipients+" motor recipients · "+cns.externalGoalCycles+" external-goal routing cycles · Cost "+cns.cost.toFixed(4)+" · "+cns.activeCycles+" functional cycles.";
    if(el("liveBioelectric")){const b=cns.bioelectric;el("liveBioelectric").textContent=b?b.excitableCells+" excitable cells · "+b.spikes+" latest impulses · "+b.relayDeliveries+" relay / "+b.endpointDeliveries+" tissue deliveries · "+b.motorDeliveries+" motor deliveries · "+b.refractoryCells+" recovering · "+b.insulatedCells+" adapted relay cells · Mean delay "+b.meanDelaySlots.toFixed(2)+" model slots · "+b.adaptations+" learned changes · "+b.lifetimeSpikes+" total impulses · "+b.edgeChecks+"/"+b.maxEdgeChecks+" propagation checks. Existing neural energy envelope.":"Awaiting viable neural tissue and local demand; no impulses recorded.";}

    const renal=window.AriMorphogenesis.inspect(l.body).renal;
    if(el("liveRenal"))el("liveRenal").textContent=renal.competentCells+" competent cells · "+renal.candidateGroups+" candidate / "+renal.activeGroups+" active filters · "+renal.outletCells+" exposed outlets · Waste excreted "+renal.wasteExcreted.toFixed(3)+" · Nutrient recovered "+renal.reabsorbedStock.toFixed(3)+" / "+renal.filteredStock.toFixed(3)+" sampled · Lost "+renal.nutrientLost.toFixed(3)+" · Cost "+renal.cost.toFixed(4)+" · "+renal.activeCycles.toLocaleString()+" functional cycles.";
    const death=window.AriMorphogenesis.inspect(l.body).apoptosis;
    if(el("liveApoptosis"))el("liveApoptosis").textContent=death.stressedCells+" stressed / "+death.highDamageCells+" high-damage cells · "+death.candidates+" eligible injuries / "+death.blockedCandidates+" blocked by safeguards last cycle · "+death.programmedDeaths+" lifetime programmed deaths · "+death.recoveries+" high-damage recoveries · Last recycled stock "+death.nutrientRecycled.toFixed(3)+" · Matter "+death.matterRecycled.toFixed(3)+" · Cost "+death.cost.toFixed(4)+" · Cooldown "+death.cooldown+" cycles.";
    el("liveFlow").textContent="Ambient +"+l.lastAmbient.toFixed(3)+" · Harvest +"+l.lastHarvest.toFixed(3)+" · Cost −"+l.lastCost.toFixed(3)+" energy units";
    el("liveGenome").textContent="Body traits: efficiency "+pct(l.traits[0])+" · recovery "+pct(l.traits[1])+" · sensitivity "+pct(l.traits[2])+" · "+l.adaptation.phase+" "+l.adaptation.count+"/24 normal idle cycles without conversation workload · score: balance, forecast, fatigue, energy and waste (lower is better)";
    const cog=window.AriLifeRuntime.cognitiveSummary(s);
    if(el("liveCognitiveCoupling"))el("liveCognitiveCoupling").textContent=cog.turns+" observed chat turns · Work "+pct(cog.work)+" · Evidence gaps "+pct(cog.evidenceGap)+" · Memory demand "+pct(cog.memoryDemand)+" · "+cog.memoryWrites+" verified memory-write turns · "+cog.affectedCycles+" affected active cycles · "+cog.extraEnergy.toFixed(3)+" extra simulated energy units spent. "+cog.semanticTurns+" semantic observations · "+cog.learnedProfiles+"/5 learned experience profiles · Novelty "+pct(cog.semanticNovelty)+" · Ambiguity "+pct(cog.semanticAmbiguity)+" · Social relevance "+pct(cog.socialSalience)+" · Integration "+pct(cog.semanticIntegration)+" · Prediction error "+pct(cog.semanticSurprise)+".";
    if(el("liveEmbodiment")){const b=cog.embodied;el("liveEmbodiment").textContent=b.proposed+" proposed · "+b.evaluated+" evaluated · "+b.changed+" changed actual decisions · "+b.rejected+" rejected/expired · Pending "+["none","replenish","recover","explore"][b.pendingGoal]+" · Last changed-action forecast-relative reward "+b.lastForecastRelativeReward.toFixed(3)+".";}
    const a=cog.autonomous;if(el("liveAutonomy"))el("liveAutonomy").textContent=["Balanced","Replenish","Recover","Explore / reduce prediction error"][a.need]+" · "+a.persistentCycles+" persistent cycles · "+a.localProposals+" local goals · "+a.changed+" changed decisions · "+a.improved+" observed need reductions · "+a.escalations+" unresolved escalation events · "+a.cloudQueued+" model goals queued. "+(a.ready?"Higher review eligible.":a.pending?"Review pending.":"Local regulation.");
    if(!boost&&reviewArmed&&a.ready&&!reviewBusy&&session&&!document.hidden)queueMicrotask(maybeReview);
    const b=l.body,m=window.AriMorphogenesis,f=m.inspect(b);
    el("labOverviewCells").textContent=f.n+"/"+f.limit;el("labOverviewAction").textContent=el("liveAction").textContent;
    el("liveMorphology").textContent=pct(f.delivery);el("liveCells").textContent=f.n;el("liveTissues").textContent=f.tissues+" · largest "+f.largest;el("liveMatter").textContent=b.material.toFixed(2);el("liveBirths").textContent=b.births+" / "+b.losses;el("liveSpecialized").textContent=b.specialized;el("liveGrowthCost").textContent=b.lastEnergy.toFixed(3);
    if(el("liveMembrane"))el("liveMembrane").textContent=f.membrane.deformedCells+" / "+f.n+" deformable cells · Mean aspect "+f.membrane.meanAspect.toFixed(2)+" · Strain "+pct(f.membrane.meanStrain)+" · Est. local packing gain "+pct(f.membrane.meanPackingGain)+".";
    if(el("liveCellMind")){const m=f.cellMind;el("liveCellMind").textContent=m.experiencedCells+"/"+f.n+" experienced · "+m.learnedCells+" learned preferences · "+m.observations+" observations · "+m.valueUpdates+" value updates · "+m.neighborObservations+" local peer observations · "+m.birthTransfers+" parent-to-daughter transfers · Prediction error "+pct(m.lastForecastError)+" (last-value baseline "+pct(m.lastPersistenceError)+") · Last mean reward "+m.lastMeanReward.toFixed(4)+" · Actions: "+m.actions.map((n,i)=>m.labels[i]+" "+n).join(" / ")+".";}
    if(el("liveCollective")){const c=f.collective;el("liveCollective").textContent=c.signalingCells+"/"+f.n+" signaling · "+c.learnedRelayCells+" learned relays · "+c.learnedCooperationCells+" learned cooperation · Latest routes "+c.lastTransmittedMessages+"/"+c.lastCandidateMessages+" ("+pct(c.lastSuppressionRatio)+" suppressed) · Neural energy "+c.lastEnergyCost.toFixed(5)+" · "+c.predictiveWarnings+" predictive alerts · "+c.reflexActions+" reflexes · "+c.inhibitedChannels+" inhibited channels · "+c.prunedContactAttempts+" weak routes skipped · "+c.consolidationCycles+" reduced-activity learning cycles · "+c.efficientCycles+" efficiency cycles."; }
    if(el("liveArchitecture")&&f.architecture){const a=f.architecture;el("liveArchitecture").textContent=a.support.clusters+" support tissues · largest "+a.support.largest+" cells · "+a.mineralized+" mineralized cells · "+a.muscle.clusters+" contractile tissues · largest "+a.muscle.largest+" cells · fiber coherence "+pct(a.meanFiberCoherence)+" · resource-location dependence "+pct(a.spatialDependence)+" · resource access by patch "+a.resourceAccess.map(v=>Math.round(v*100)+"%").join(" / ")+". Derived from current contacts, not a preset body plan."; }
    if(el("liveGenetics")){const g=f.genetics;el("liveGenetics").textContent=g.genotypes.length+" / 16 genotypes · "+g.variantCells+"/"+f.n+" non-neutral cells · "+g.reproductions+" inherited divisions · "+g.mutations+" mutation events · "+g.replacements+" renewals · Diversity "+pct(g.diversity)+". "+g.loci.map(x=>x.label+" "+pct(x.frequency)).join(" · ")+".";}
    const habitat=window.AriLifeRuntime.habitatStatus(s);
    el("liveHabitatPressure").textContent=(habitat.enabled?habitat.season+" · Local pressure "+pct(habitat.currentPressure)+" · Patch pressure "+habitat.patchPressure.map(pct).join(" / "):"Adaptive pressure paused")+" · "+habitat.pressureCycles+" pressure cycles / "+habitat.recoveryCycles+" recovery cycles · Last additional maintenance "+habitat.lastCost.toFixed(4)+" · Local stock converted to waste "+habitat.lastWear.toFixed(3)+".";
    el("liveHabitatToggle").textContent=habitat.enabled?"Pause adaptive habitat":"Enable adaptive habitat";el("liveHabitatToggle").disabled=boost;
    if(el("liveEcology")){const eco=window.AriLifeRuntime.ecology(s);el("liveEcology").textContent=eco.patches.map(p=>"Patch "+p.patch+": "+pct(p.available)+" available · "+pct(p.fertility)+" fertility · "+pct(p.regrowth)+" regrowth/cycle").join(" | ")+" · Seasonal period "+eco.period+" cycles.";}
    el("liveContacts").textContent=f.contacts;el("livePressure").textContent=pct(f.pressure);el("liveMatrix").textContent=pct(f.matrix);el("liveMovement").textContent=f.movement.toFixed(3)+" cell units";
    for(const [id,value] of [["liveSupportLinks",f.skeletalLinks],["liveStiffness",pct(f.stiffness)],["liveMuscleLinks",f.contractileLinks],["liveMotorLinks",f.motorLinks],["liveAttachments",f.attachments],["liveConduits",f.conduits],["liveDistance",f.distance.toFixed(3)],["liveContraction",pct(f.contraction)],["liveWork",f.work.toFixed(4)],["liveNutrients",pct(f.nutrients)],["liveFlux",f.flux.toFixed(3)],["liveWaste",pct(f.waste)],["liveClearance",f.clearance.toFixed(3)],["liveLoad",pct(f.load)],["liveExcitation",pct(f.excitation)]])el(id).textContent=value;
    el("liveMotorReach").textContent=pct(f.motorReach);el("liveSupportReach").textContent=pct(f.supportReach);el("liveTransportReach").textContent=pct(f.transportReach);
    el("liveIntegratedMuscle").textContent=f.integratedMuscle+" / "+f.counts[7];
    el("liveIntegrationStatus").textContent="Integrated muscles: local excitation "+pct(f.integratedExcitation)+" · nutrient availability "+pct(f.integratedNutrients)+".";
    const nav=l.nav,countBits=x=>x.toString(2).replaceAll("0","").length;
    el("liveBodyDepth").textContent=f.depthSpan.toFixed(2)+" cell units";el("liveBodyLayers").textContent=String(f.depthLayers);el("liveHabitatDepth").textContent=f.z.toFixed(3);
    el("liveNavDistance").textContent=nav.distance.toFixed(3);el("liveNavRegions").textContent=countBits(nav.seen)+" / 16";
    el("liveNavProgress").textContent=nav.progress.toFixed(3);el("liveNavAttempts").textContent=nav.n.reduce((a,b)=>a+b,0);
    el("liveNavGait").textContent=(rhythm.mode===2?"Spontaneous practice":nav.gait<0?"Resting":"Directed movement "+(nav.gait+1))+" · Learned progress estimates: "+nav.q.map((v,i)=>(i+1)+": "+v.toFixed(3)+" ("+nav.n[i]+" trials)").join(" · ");
    drawHabitat(f,habitat);
    el("liveCapacity").value=String(f.limit);el("liveCapacityCount").textContent=f.n+" / "+f.limit;el("liveCandidateChecks").textContent=f.checks.toLocaleString();el("liveSnapshotBytes").textContent=(new TextEncoder().encode(JSON.stringify(s)).length/1024).toFixed(1)+" KiB decoded";el("liveCapacityStatus").textContent=f.n>=f.limit?"Growth ceiling reached; existing tissue will continue remodeling.":"Births depend on internal needs and resources.";
    el("liveCellTypes").textContent=f.counts.slice(1).map((n,i)=>m.names[i+1]+" "+n).join(" · ");
    el("liveNeeds").textContent="Unmet needs: "+b.needs.map((v,i)=>m.names[i+2]+" "+pct(v)).join(" · ");
    el("liveFunctions").textContent="Active function: "+[f.metabolism,f.transport,f.sensing,f.repair].map((v,i)=>m.names[i+2]+" "+pct(v)).join(" · ");
    el("liveIsolation").textContent=b.remaining?m.names[b.isolation]+" function suppressed · "+b.remaining+" cycles left":"All cell functions enabled.";
    const c=l.comm,cm=window.AriCommunication,code=cm.visible(c),w=c.w;
    el("liveCommAction").textContent=w?(code?cm.sequence(c).map(x=>cm.PATTERNS[x]).join(" → ")+" · "+w[2]*4+"s to respond":w[0]?"Muted pattern":"Silence window"):"Quiet";
    el("labOverviewSignal").textContent=el("liveCommAction").textContent;
    const totals=c.stats.slice(1).reduce((a,x)=>a.map((v,i)=>v+x[i]),[0,0,0]);
    el("liveCommCount").textContent=totals[0];el("liveCommHelpful").textContent=totals[2];el("liveCommAborted").textContent=c.aborted;
    const needs=cm.needs(s),ctx=needs.indexOf(Math.max(...needs));
    el("liveCommValues").textContent="Current need: "+cm.NEEDS[ctx]+" · Learned reward estimates: "+c.q.slice(ctx*5,ctx*5+5).map((v,i)=>cm.PATTERNS[i]+" "+v.toFixed(3)).join(" · ");
    el("liveNeedReadings").textContent=needs.map((v,i)=>cm.NEEDS[i]+" "+pct(v)).join(" · ")+" · "+b.needs.map((v,i)=>m.names[i+2]+" "+pct(v)).join(" · ");
    el("liveLanguageInfluence").textContent=l.languageEffects[1]+" / "+l.languageEffects[0]+" eligible live choices changed versus the no-sign scoring baseline.";
    el("liveCommControl").textContent=(c.trial?c.trial+" active cycles left · ":"No active trial · ")+c.control.map((x,i)=>(i?"Visible":"Muted")+": "+x[1]+"/"+x[0]+" responses, "+x[2]+" helpful").join(" · ");
    ["liveCommResources","liveCommRecovery","liveCommCue"].forEach(id=>el(id).disabled=boost||c.aid===s.tick+1);
    const rows=(id,values)=>{const target=el(id);target.replaceChildren();if(!values.length){const row=document.createElement("tr"),cell=document.createElement("td");cell.colSpan=target.closest("table")?.querySelectorAll("thead th").length||1;cell.textContent="No observations yet.";row.append(cell);target.append(row);return;}for(const cells of values){const row=document.createElement("tr");for(const value of cells){const cell=document.createElement("td");cell.textContent=String(value);row.append(cell);}target.append(row);}};
    rows("liveLanguageDictionary",cm.dictionary(c).map(x=>[x.glyph,x.need<0?"Unresolved":cm.NEEDS[x.need]+" association",x.n?pct(x.share)+" · "+x.n+" windows":"No visible windows",x.replies+" replied / "+x.helpful+" helpful",x.action?cm.RESPONSES[x.action]+" · "+x.actionCount+"/"+x.benefits+" relevant improvements":"Not established",x.visible[0]&&x.muted[0]?"Visible "+x.visible[1]+"/"+x.visible[0]+" vs muted "+x.muted[1]+"/"+x.muted[0]:"Awaiting both trial arms"]));
    rows("liveCommStats",c.stats.map((x,i)=>[cm.PATTERNS[i],...x]));
    rows("liveCommTrace",[...c.trace].reverse().map(([tick,a,need,v,res,delta,reward,trial,second=0])=>[tick,cm.PATTERNS[a]+(second?" → "+cm.PATTERNS[second]:""),cm.NEEDS[need],a?(v?"Visible":"Muted"):"Quiet",cm.RESPONSES[res],delta.toFixed(3),reward.toFixed(3)]));
    const sm=window.AriSemiogenesis,ss=l.semi,lexicon=sm.inspect(ss),combos=cm.combinations(c),metrics=ss.m;
    signUI?.update(s);el("labOverviewSigns").textContent=lexicon.length+"/"+sm.MAX;
    el("liveSemiSlots").textContent=lexicon.length+"/"+sm.MAX;el("liveSemiEvents").textContent=metrics[3]+"/"+metrics[2]+" · "+metrics[1]+" observed";el("liveSemiTeaching").textContent=metrics[4];el("liveSemiProbe").textContent=metrics[6]+"/"+metrics[5]+" · "+metrics[7]+" abstained";el("liveSemiRandom").textContent=metrics[8]+"/"+metrics[5];el("liveSemiCombos").textContent=combos.filter(x=>x.second).reduce((sum,x)=>sum+x.count,0);
    el("liveSemiHint").textContent=ss.h?"Learned cue biases foraging toward "+sm.SECTORS[ss.h[0]]+" · "+ss.h[1]+" cycles · "+ss.h[2]+"% learned confidence":"No active learned field cue. Ari chooses its own actions.";
    el("liveSemiShowing").textContent="Showing "+Math.min(50,lexicon.length)+" most recent of "+lexicon.length+" learned signs; full memory is included in the state export.";
    rows("liveSemiLexicon",lexicon.slice(-50).reverse().map(x=>[x.sign,x.event.guess<0?"Uncertain":sm.EVENTS[x.event.guess],x.event.confidence+"% · "+x.event.n+" observations",x.sector.guess<0?"Uncertain":sm.SECTORS[x.sector.guess],x.sector.confidence+"% · "+x.sector.n+" observations"]));
    rows("liveSemiCombinationTable",combos.sort((a,b)=>b.count-a.count).map(x=>[cm.NEEDS[x.need],cm.PATTERNS[x.first]+(x.second?" → "+cm.PATTERNS[x.second]:""),x.count,x.value.toFixed(2)]));
    const trace=el("liveObservations");trace.replaceChildren();
    for(const [tick,energy,reserve,fatigue,action,env,cognition] of [...l.observations].reverse()){
      const row=document.createElement("tr");
      for(const v of [tick,pct(energy),pct(reserve/window.AriLifeRuntime.RESERVE_MAX),pct(fatigue),action===4?"Rest":"Forage "+(action+1),["Normal","Shift","Scarcity"][env],cognition?"Thinking":"Idle"]){const cell=document.createElement("td");cell.textContent=String(v);row.append(cell);}trace.append(row);
    }
  }
  function reviewToggle(armed,message){
    reviewArmed=armed;const b=el("liveReviewToggle");b.setAttribute("aria-pressed",String(armed));b.textContent=armed?"Disable funded review":"Enable one funded review";
    if(message)el("liveReviewStatus").textContent=message;
    if(!armed&&reviewController){reviewController.abort();reviewController=null;}
  }
  async function maybeReview(){
    if(!reviewArmed||reviewBusy||!session||document.hidden||session.clockStats().speed>1)return;
    reviewBusy=true;const owner=session;let request=null,goal=0;
    try{
      const auth=await window.calbuddySupabase?.auth?.getSession?.(),token=auth?.data?.session?.access_token;
      if(!token||owner!==session||!reviewArmed||document.hidden)return;
      request=await owner.beginAutonomousReview();if(!request)return;
      const controller=new AbortController();reviewController=controller;
      el("liveReviewStatus").textContent="Ari requested higher-level review. Awaiting a bounded goal…";
      const response=await fetch("/api/ari-owner-intelligence-controls?autonomous_review=1",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(request),signal:controller.signal,cache:"no-store"});
      const data=await response.json().catch(()=>({}));
      if(response.ok&&data.success&&data.tick===request.tick&&Number.isInteger(data.goal)&&data.goal>=0&&data.goal<=3&&reviewArmed&&session===owner&&!document.hidden)goal=data.goal;
      if(session===owner)el("liveReviewStatus").textContent=response.ok&&data.success?(goal?"Model proposed a goal; physiological gate will evaluate it.":"Model abstained or the review expired."):(response.status===429?"Daily review budget exhausted.":"Review unavailable; no automatic retry.");
    }catch{if(session===owner)el("liveReviewStatus").textContent="Review stopped or unavailable; no automatic retry.";}
    finally{if(request&&session===owner)await owner.finishAutonomousReview(request.tick,goal);reviewController=null;reviewBusy=false;if(request)reviewToggle(false);}
  }
  el("liveReviewToggle")?.addEventListener("click",()=>{
    if(reviewArmed){reviewToggle(false,"Funded review disabled.");return;}
    if(session&&window.confirm("Allow Ari one paid OpenAI review if local regulation repeatedly fails, while this tab is open? Maximum one attempt per rolling 24 hours. Your API credits may be used.")){reviewToggle(true,"Armed for one eligible internal need; otherwise local only.");void maybeReview();}
  });
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&reviewArmed)reviewToggle(false,"Funded review stopped on leaving the tab.");});
  function lock(){
    if(el("sharedGaitStatus"))el("sharedGaitStatus").textContent="";
    cellView?.reset();crawlView?.reset();anatomyView?.reset();researchView?.reset();
    reviewToggle(false,"Local cognition active; paid review off.");el("liveReviewToggle").disabled=true;
    session?.close();session=null;dispose?.();dispose=null;state=null;probeHistory=[];
    el("liveLanguageDictionary").replaceChildren();
    for(const id of interventions)if(el(id))el(id).disabled=true;el("liveBackgroundToggle").disabled=true;el("liveBackgroundStatus").textContent="Verifying owner access…";el("liveBackgroundBudget").textContent="";el("liveClockSpeed").value="1";el("liveObservations").replaceChildren();el("liveCommStats").replaceChildren();el("liveCommTrace").replaceChildren();el("liveSemiLexicon").replaceChildren();el("liveSemiCombinationTable").replaceChildren();el("liveOrganProbeRows").replaceChildren();el("liveProbeStatus").textContent="";signUI?.reset();
    el("liveStatus").textContent="Owner verification required.";
  }
  let cells=false,muscles=false;
  el("labMuscles")?.addEventListener("click",()=>{
    cells=false;muscles=!muscles;mountBodyView();
  });
  el("labFormSwitch")?.addEventListener("click",()=>{cells=!cells;muscles=false;mountBodyView();});
  function mountBodyView(){
    dispose?.();dispose=null;
    if(!session)return;
    if(window.AriForm&&el("labFormCanvas")){
      const button=el("labFormSwitch");
      el("labMuscles")?.setAttribute("aria-pressed",String(muscles));
      if(el("labMuscles"))el("labMuscles").textContent=muscles?"Show skin":"Muscles";
      button.textContent=cells?"Organism":"3D cells";
      button.setAttribute("aria-pressed",String(cells));
      el("formHint").textContent=cells?"Drag to orbit · pinch to zoom":"Animated from shared state";
      for(const id of ["liveCanvas","liveOrbitReset","liveHabitatView"])el(id).hidden=!cells;
      el("labFormCanvas").hidden=cells;
      if(!cells&&state?.live?.body.unified===2){
        el("formHint").textContent=muscles?"Muscle cells in pink · Brighter with activation":"Live skin · Drag to rotate";
        el("liveOrbitReset").hidden=false;
      }
      if(!cells){dispose=window.AriForm.mount(el("labFormCanvas"),()=>state,{lab:true,muscles,resetButton:el("liveOrbitReset")});return;}
    }
    dispose=window.AriLife3D?window.AriLife3D.mount(el("liveCanvas"),()=>state,{habitat:habitatView,resetButton:el("liveOrbitReset")}):window.AriLifeRenderer.mount(el("liveCanvas"),()=>state,()=>state?.live.lastChoice===4?"idle":"thinking",{habitat:habitatView});
    el("liveHabitatView")?.setAttribute("aria-pressed",String(habitatView));
    if(el("liveHabitatView"))el("liveHabitatView").textContent=habitatView?"Show body close-up":"Show habitat movement";
  }
  el("liveHabitatView")?.addEventListener("click",()=>{if(!session)return;habitatView=!habitatView;mountBodyView();});
  function unlock(id){
    if(!id||session?.id===id)return;lock();
    if(!window.AriSharedLifeSession){el("liveStatus").textContent="Runtime unavailable. Refresh the page.";return;}
    try{const results=JSON.parse(localStorage.getItem("arixp.owner.life.probes.v1:"+id)||"[]");probeHistory=Array.isArray(results)?results.filter(x=>Number.isFinite(x?.tick)&&Array.isArray(x?.rows)).slice(0,20):[];}catch{probeHistory=[];}
    session=window.AriSharedLifeSession.open(id,update,{owner:true});
    cells=false;muscles=false;habitatView=false;mountBodyView();
    update(session.getState(),session.getStatus());
  }
  ["liveIsolateMetabolism","liveIsolateTransport","liveIsolateSensing","liveIsolateRepair","liveIsolateSupport","liveIsolateMuscle"].forEach((id,i)=>el(id).addEventListener("click",()=>{if(session&&window.confirm("Temporarily suppress this function in your shared Ari for 12 active cycles? Its cells remain intact."))session.isolate(i+2);}));
  el("liveBackgroundToggle").addEventListener("click",async()=>{
    if(!session||backgroundBusy||!session.backgroundStatus())return;
    backgroundBusy=true;el("liveBackgroundToggle").disabled=true;
    const current=session;try{const ok=await current.setBackgroundEnabled(!current.backgroundStatus().enabled);if(!ok&&session===current)el("liveBackgroundStatus").textContent="Control unavailable · try again.";}
    finally{backgroundBusy=false;el("liveBackgroundToggle").disabled=!session?.backgroundStatus();}
  });
  el("liveHabitatToggle").addEventListener("click",async()=>{if(!session||!state)return;el("liveHabitatToggle").disabled=true;try{await session.setHabitatEnabled(!state.live.hab?.enabled);}finally{el("liveHabitatToggle").disabled=!session||session.clockStats().speed>1;}});
  el("liveClockSpeed").addEventListener("change",()=>{
    if(!session)return;const value=Number(el("liveClockSpeed").value);
    if(value>1&&(reviewArmed||reviewBusy)){el("liveClockSpeed").value=String(session.clockStats().speed);el("liveClockStatus").textContent="Disable or finish the funded review before boosting.";return;}
    if(value>1&&!window.confirm("Accelerate the shared Ari for up to five minutes? This runs full cellular cycles on the shared server and can use additional Vercel compute during the boost. Development cannot be undone by selecting normal speed. Human communication pauses during the boost.")){el("liveClockSpeed").value=String(session.clockStats().speed);return;}
    if(!session.setClockSpeed(value)){el("liveClockSpeed").value=String(session.clockStats().speed);el("liveClockStatus").textContent="Boost unavailable until account sync and active communication trials or cognitive goals are complete.";}
  });
  el("liveCapacity").addEventListener("change",()=>session?.setCapacity(Number(el("liveCapacity").value)));
  el("liveOrganProbe").addEventListener("click",()=>{
    if(!session||!state||improvementBusy)return;const at=state.tick,rows=window.AriLifeRuntime.organProbe(state),target=el("liveOrganProbeRows");target.replaceChildren();
    for(const {label,available,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,available?enabled.toFixed(4):"Not developed",available?suppressed.toFixed(4):"—"]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
    probeHistory=[{at:Date.now(),tick:at,modelRevision:16,rows},...probeHistory].slice(0,20);try{localStorage.setItem("arixp.owner.life.probes.v1:"+session.id,JSON.stringify(probeHistory));}catch{};
    el("liveProbeStatus").textContent="Matched one-cycle and 12-cycle fixed-body comparisons from tick "+at+". A difference is model evidence, not independent validation or proof of an organ.";
  });
  // Experimental arms run on disposable owner-device clones only.
  // No session step, sync, review, or live-state write is performed.
  el("liveImprovementProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,at=state.tick,source=structuredClone(state),R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const button=el("liveImprovementProbe"),status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    button.disabled=true;el("liveOrganProbe").disabled=true;if(el("liveLocomotionProbe"))el("liveLocomotionProbe").disabled=true;if(el("livePhysicsProbe"))el("livePhysicsProbe").disabled=true;if(el("liveSelectionProbe"))el("liveSelectionProbe").disabled=true;if(el("liveBiomechProbe"))el("liveBiomechProbe").disabled=true;if(el("liveIntrinsicProbe"))el("liveIntrinsicProbe").disabled=true;if(el("liveJointProbe"))el("liveJointProbe").disabled=true;if(el("liveCorridorProbe"))el("liveCorridorProbe").disabled=true;if(el("liveRemodelProbe"))el("liveRemodelProbe").disabled=true;if(el("liveDifferentiationProbe"))el("liveDifferentiationProbe").disabled=true;if(el("liveDevelopmentMemoryProbe"))el("liveDevelopmentMemoryProbe").disabled=true;
    const keys=["regulatoryExpression","structuralRemodel","targetedNeural","needCoupling"],all=Object.fromEntries(keys.map(k=>[k,true]));
    try{
      const run=async (flags,label)=>{
        let s=structuredClone(source),cost=0,need=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed");
          status.textContent=label+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          s=R.step(s,{improvements:flags===null?R.release36Policy(s):flags});cost+=s.live.lastCost;need+=Math.max(...R.autonomousNeeds(s));
        }
        const b=B.inspect(s.live.body);
        return {cost,meanNeed:need/6,coverage:b.cns.coverage,stock:b.nutrients,waste:b.waste,energy:s.energy,support:b.counts[6],sensory:b.counts[4],muscle:b.integratedMuscle,distance:s.live.nav.distance-source.live.nav.distance,cellCount:b.n,reliability:s.live.cx.b[6],cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      };
      const baseline=await run({},"Baseline"),rows=[];
      for(const key of [...keys,"all","guarded release 36"]){
        const on=await run(key==="guarded release 36"?null:key==="all"?all:{[key]:true},key);
        for(const metric of Object.keys(baseline))rows.push({label:key+" · "+metric,available:true,enabled:on[metric],suppressed:baseline[metric]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:16,experiment:"release36-guarded-and-candidates",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six-cycle candidate and guarded Release 36 arms compared with unchanged Release 35 from tick "+at+". Local experiment only; shared organism untouched.";
    }catch(e){if(session===owner)status.textContent="Candidate experiment stopped: "+e.message;}
    finally{improvementBusy=false;if(session===owner){button.disabled=false;el("liveOrganProbe").disabled=false;if(el("liveLocomotionProbe"))el("liveLocomotionProbe").disabled=false;if(el("livePhysicsProbe"))el("livePhysicsProbe").disabled=false;if(el("liveSelectionProbe"))el("liveSelectionProbe").disabled=false;if(el("liveBiomechProbe"))el("liveBiomechProbe").disabled=false;if(el("liveIntrinsicProbe"))el("liveIntrinsicProbe").disabled=false;if(el("liveJointProbe"))el("liveJointProbe").disabled=false;if(el("liveCorridorProbe"))el("liveCorridorProbe").disabled=false;if(el("liveRemodelProbe"))el("liveRemodelProbe").disabled=false;if(el("liveDifferentiationProbe"))el("liveDifferentiationProbe").disabled=false;if(el("liveDevelopmentMemoryProbe"))el("liveDevelopmentMemoryProbe").disabled=false;}}
  });
  el("liveLocomotionProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>el(id).disabled=true);
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,contactCycles=0,work=0,progress=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed");
          status.textContent=mode+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          const flags=R.release36Policy(s),eligible=Boolean(flags.structuralRemodel);
          s=mode==="Guarded motor practice"?R.step(s,{improvements:R.release37Policy(s)}):R.step(s,{improvements:{...flags,...(eligible&&mode==="Adaptive shape" ? {embodiedLocomotion:"adaptive"}:eligible&&mode==="Contact only"?{embodiedLocomotion:"contact"}:{})}});
          const f=B.inspect(s.live.body);cost+=s.live.lastCost;contactCycles+=f.locomotor?.contactContrast>0?1:0;work+=f.locomotor?.allocatedWork||0;progress+=s.live.nav.lastProgress;
        }
        const f=B.inspect(s.live.body),old=B.inspect(source.live.body);
        return {cost,energy:s.energy,distance:s.live.nav.distance-source.live.nav.distance,progress,motorWork:work,contactCycles,learningUpdates:(f.locomotor?.learningUpdates||0)-(old.locomotor?.learningUpdates||0),strategyUpdates:(f.locomotor?.acceptedStrategies||0)-(old.locomotor?.acceptedStrategies||0),muscles:f.integratedMuscle,coverage:f.cns.coverage,stock:f.nutrients,waste:f.waste,skin:f.skin.coverage,cellCount:f.n,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const baseline=await run("Release 36 control"),rows=[];
      for(const mode of ["Guarded motor practice","Adaptive shape","Contact only"]){
        const on=await run(mode);for(const label of Object.keys(baseline))rows.push({label:mode+" · "+label,available:true,enabled:on[label],suppressed:baseline[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:16,experiment:"release37-embodied-locomotion",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six matched cycles per arm from tick "+at+". Local clones only. Contact-only and adaptive shape are research arms, not live defaults.";
    }catch(e){if(session===owner)status.textContent="Locomotion experiment stopped: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>el(id).disabled=false);}
  });
  el("livePhysicsProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>el(id).disabled=true);
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,work=0,progress=0,activeCycles=0,activeDistance=0,samples=0,reactions=0,transitions=0,traction=0,support=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed");
          status.textContent=mode+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          const flags=R.release37Policy(s),eligible=flags.embodiedLocomotion==="practice",before=s.live.nav.distance,old=B.inspect(s.live.body).locomotor?.environment;
          s=mode==="Guarded R38"?R.step(s,{improvements:R.release38Policy(s)}):R.step(s,{improvements:{...flags,...(eligible&&mode==="Contact-only R37"?{embodiedLocomotion:"contact"}:eligible&&mode==="Reaction-only R38"?{embodiedLocomotion:"adaptive",environmentPhysics:"reaction"}:{})}});
          const f=B.inspect(s.live.body),e=f.locomotor?.environment;
          cost+=s.live.lastCost;work+=f.locomotor?.allocatedWork||0;progress+=s.live.nav.lastProgress;
          if(eligible){activeCycles++;activeDistance+=s.live.nav.distance-before;}
          if((e?.sampleCycles||0)>(old?.sampleCycles||0)){samples++;traction+=e.meanTraction;support+=e.meanSupport;}
          if((e?.reactionCycles||0)>(old?.reactionCycles||0))reactions++;
          if((e?.acceptedPhysicalTransitions||0)>(old?.acceptedPhysicalTransitions||0))transitions++;
        }
        const f=B.inspect(s.live.body);
        return {cost,energy:s.energy,distance:s.live.nav.distance-source.live.nav.distance,progress,activeCycles,activeDistance,motorWork:work,samples,reactions,transitions,meanTraction:traction/Math.max(1,samples),meanSupport:support/Math.max(1,samples),muscles:f.integratedMuscle,coverage:f.cns.coverage,stock:f.nutrients,waste:f.waste,skin:f.skin.coverage,cellCount:f.n,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const baseline=await run("R37 motor practice"),rows=[];
      for(const mode of ["Guarded R38","Contact-only R37","Reaction-only R38"]){
        const on=await run(mode);for(const label of Object.keys(baseline))rows.push({label:mode+" · "+label,available:true,enabled:on[label],suppressed:baseline[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:16,experiment:"release38-environmental-physics",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six matched cycles per arm from tick "+at+". Clones only; reaction-only is not the live default.";
    }catch(e){if(session===owner)status.textContent="Physics experiment stopped: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>el(id).disabled=false);}
  });
  el("liveSelectionProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>el(id).disabled=true);
    const modes={baseline:"R38 baseline",guarded:"R39 guarded",locality:"Proximity restriction",reactionControl:"R38 reaction control",terrain:"Variable terrain",motor:"Contextual motor selection",efficiency:"Motor + energy efficiency",combined:"Combined research"};
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,harvest=0,work=0,active=0,activeDistance=0,physical=0,potential=0,samples=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped before applying any result.");
          status.textContent=modes[mode]+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          const flags=R.selectionExperimentPolicy(s,mode),prior=s.live.nav.distance,old=B.inspect(s.live.body).locomotor;
          s=R.step(s,{improvements:flags});
          const f=B.inspect(s.live.body),q=f.locomotor?.selection,prev=old?.selection;
          cost+=s.live.lastCost;harvest+=s.live.lastHarvest;work+=f.locomotor?.allocatedWork||0;
          if(flags.environmentPhysics){active++;activeDistance+=s.live.nav.distance-prior;}
          if((q?.cycles||0)>(prev?.cycles||0)){samples+=q.participatingSamples-(prev?.participatingSamples||0);physical+=q.physicalTransitions-(prev?.physicalTransitions||0);potential+=q.lastPotentialGain;}
          else if(flags.environmentPhysics&&!flags.selectionMask)physical+=Math.max(0,(f.locomotor?.environment?.acceptedPhysicalTransitions||0)-(old?.environment?.acceptedPhysicalTransitions||0));
        }
        const f=B.inspect(s.live.body);
        return {cost,harvest,harvestPerCost:harvest/Math.max(.0001,cost),energy:s.energy,reserve:s.live.reserve,distance:s.live.nav.distance-source.live.nav.distance,activeCycles:active,activeDistance,physicalTransitions:physical,potentialGain:potential,localSamples:samples,motorWork:work,cells:f.n,muscles:f.integratedMuscle,neuralCoverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const base=await run("baseline"),reaction=await run("reactionControl"),rows=[];
      for(const mode of ["guarded","locality","reactionControl","terrain","motor","efficiency","combined"]){
        const on=mode==="reactionControl"?reaction:await run(mode),reference=["terrain","motor","efficiency","combined"].includes(mode)?reaction:base;
        for(const label of Object.keys(base))rows.push({label:modes[mode]+" · "+label,available:true,enabled:on[label],suppressed:reference[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(label.includes("potentialGain")?8:4),suppressed.toFixed(label.includes("potentialGain")?8:4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:16,experiment:"release39-environmental-selection",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six matched cycles per arm from tick "+at+". Guarded/proximity vs R38; terrain, motor, efficiency and combined vs R38 reaction-only. Clones only; local evidence does not imply a live movement upgrade.";
    }catch(e){if(session===owner)status.textContent="Selection experiment stopped; shared organism unchanged: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>el(id).disabled=false);}
  });
  el("liveBiomechProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>el(id).disabled=true);
    const modes={baseline:"R39 baseline",guarded:"R40 guarded rehearsal",practice:"Replacement practice research",reactionControl:"R39 reaction control",coordination:"Muscle coordination",flexibility:"Structural flexibility",accumulation:"Residual accumulation",anchoring:"Dynamic anchoring",combined:"Combined research"};
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,harvest=0,work=0,eligible=0,activeDistance=0,physical=0,rehearsals=0,accepted=0,carry=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          status.textContent=modes[mode]+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          const flags=R.biomechanicsExperimentPolicy(s,mode),prior=s.live.nav.distance,old=B.inspect(s.live.body).locomotor;
          s=R.step(s,{improvements:flags});const f=B.inspect(s.live.body),q=f.locomotor?.biomechanics,prev=old?.biomechanics;
          cost+=s.live.lastCost;harvest+=s.live.lastHarvest;work+=f.locomotor?.allocatedWork||0;
          if(flags.environmentPhysics){eligible++;activeDistance+=s.live.nav.distance-prior;}
          if((q?.cycles||0)>(prev?.cycles||0)){rehearsals+=q.rehearsalProposals-(prev?.rehearsalProposals||0);accepted+=q.rehearsalAccepted-(prev?.rehearsalAccepted||0);carry+=q.carryApplications-(prev?.carryApplications||0);physical+=q.physicalTransitions-(prev?.physicalTransitions||0);}
          else if(flags.environmentPhysics)physical+=Math.max(0,(f.locomotor?.environment?.acceptedPhysicalTransitions||0)-(old?.environment?.acceptedPhysicalTransitions||0));
        }
        const f=B.inspect(s.live.body),b=B.inspect(source.live.body);
        return {cost,harvest,energy:s.energy,reserve:s.live.reserve,distance:s.live.nav.distance-source.live.nav.distance,eligibleCycles:eligible,activeDistance,committedTransitions:physical,rehearsalProposals:rehearsals,rehearsalAccepted:accepted,carryApplications:carry,motorWork:work,cells:f.n,muscles:f.integratedMuscle,neuralCoverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,oldMotorLearning:f.locomotor.learningUpdates-b.locomotor.learningUpdates,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const base=await run("baseline"),reaction=await run("reactionControl"),rows=[];
      for(const mode of ["guarded","practice","reactionControl","coordination","flexibility","accumulation","anchoring","combined"]){
        const on=mode==="reactionControl"?reaction:await run(mode),reference=["coordination","flexibility","accumulation","anchoring","combined"].includes(mode)?reaction:base;
        for(const label of Object.keys(base))rows.push({label:modes[mode]+" · "+label,available:true,enabled:on[label],suppressed:reference[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:17,experiment:"release40-biomechanics",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six matched cycles per arm from tick "+at+". Guarded rehearsal and replacement practice vs R39; each physical research arm vs R39 reaction control. Clones only; rehearsal is not committed movement.";
    }catch(e){if(session===owner)status.textContent="Biomechanics experiment stopped; shared organism unchanged: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>el(id).disabled=false);}
  });
  // Owner-device only; never forwards candidate state to the shared session.
  el("liveIntrinsicProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>{if(el(id))el(id).disabled=true;});
    const modes={baseline:"R40 baseline",pressure:"Localized resource pressure",motivation:"Pressure + motivation",anatomy:"Pressure + anatomy",combined:"Pressure + both",softMotivation:"Existing habitat + motivation",softAnatomy:"Existing habitat + anatomy",softCombined:"Existing habitat + both"};
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,harvest=0,work=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          status.textContent=modes[mode]+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          s=R.step(s,{improvements:R.intrinsicExperimentPolicy(s,mode)});
          cost+=s.live.lastCost;harvest+=s.live.lastHarvest;work+=B.inspect(s.live.body).locomotor?.allocatedWork||0;
        }
        const f=B.inspect(s.live.body),a=s.live.intrinsic||{},prior=B.inspect(source.live.body);
        return {cost,harvest,energy:s.energy,reserve:s.live.reserve,distance:s.live.nav.distance-source.live.nav.distance,motorWork:work,cells:f.n,integratedMuscles:f.integratedMuscle,neuralCoverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,stiffness:f.stiffness,oldMotorLearning:(f.locomotor?.learningUpdates||0)-(prior.locomotor?.learningUpdates||0),eligibleCycles:a.cycles||0,changedActions:a.changed||0,jointChanges:a.jointChanges||0,budChanges:a.growthChanges||0,stemChanges:a.roleChanges||0,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const base=await run("baseline"),pressure=await run("pressure"),rows=[];
      for(const mode of Object.keys(modes).filter(x=>x!=="baseline")){
        const on=mode==="pressure"?pressure:await run(mode),ref=["motivation","anatomy","combined"].includes(mode)?pressure:base;
        for(const label of Object.keys(base))rows.push({label:modes[mode]+" · "+label,available:true,enabled:on[label],suppressed:ref[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:16,experiment:"release41-intrinsic-research",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six matched cycles per arm from tick "+at+". Existing-habitat arms compare with R40; pressure arms compare with pressure alone. Research only: local stiffness changes are not formed joints, and short matches do not establish long-term safety.";
    }catch(e){if(session===owner)status.textContent="Intrinsic anatomy experiment stopped; shared organism unchanged: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>{if(el(id))el(id).disabled=false;});}
  });
  // Compare contact mechanics on disposable owner-device clones; never write to the live session.
  el("liveJointProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>{if(el(id))el(id).disabled=true;});
    const modes={baseline:"R40 baseline",observe:"Observe contact",fixed:"Fixed contact compliance",adaptive:"Adaptive contact compliance",protected:"Protected contact",protectedAdaptive:"Protected adaptive contact",flex:"Paired local flex",anatomy:"R41 soft anatomy"};
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,harvest=0,deformation=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          status.textContent=modes[mode]+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          s=R.step(s,{improvements:R.jointExperimentPolicy(s,mode)});
          cost+=s.live.lastCost;harvest+=s.live.lastHarvest;deformation+=B.inspect(s.live.body).movement;
        }
        const f=B.inspect(s.live.body),a=s.live.jointLab||{};
        return {cost,harvest,energy:s.energy,reserve:s.live.reserve,distance:s.live.nav.distance-source.live.nav.distance,deformation,cells:f.n,integratedMuscles:f.integratedMuscle,neuralCoverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,eligible:a.cycles||0,selected:a.selected||0,applied:a.applied||0,bends:a.bends||0,bendRadians:a.bendTotal||0,lostContacts:a.lost||0,flexAccepted:a.flexAccepted||0,positiveCredit:a.positive||0,negativeCredit:a.negative||0,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const base=await run("baseline"),observer=await run("observe"),rows=[];
      for(const mode of Object.keys(modes).filter(x=>x!=="baseline")){
        const on=mode==="observe"?observer:await run(mode),ref=["observe","anatomy"].includes(mode)?base:observer;
        for(const label of Object.keys(base))rows.push({label:modes[mode]+" · "+label,available:true,enabled:on[label],suppressed:ref[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:16,experiment:"release42-adaptive-joints-research",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six matched cycles per arm from tick "+at+". Joint arms compare with observation alone; observation and R41 compare with R40. Contact-force changes and drift are not evidence of a formed joint; measured relative bending and preservation are required. Research only.";
    }catch(e){if(session===owner)status.textContent="Joint experiment stopped; shared organism unchanged: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>{if(el(id))el(id).disabled=false;});}
  });
  // Prospective growth corridors: disposable owner-device clones only.
  el("liveCorridorProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>{if(el(id))el(id).disabled=true;});
    const modes={baseline:"R40 baseline",observe:"Observe threatened passages",fixed:"Redirect nearby growth",adaptive:"Adaptive growth",protected:"Protected parent",protectedAdaptive:"Protected adaptive",jointOnly:"R42 joint only",combined:"Joints + adaptive growth"};
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,harvest=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          status.textContent=modes[mode]+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          s=R.step(s,{improvements:R.corridorExperimentPolicy(s,mode)});
          cost+=s.live.lastCost;harvest+=s.live.lastHarvest;
        }
        const f=B.inspect(s.live.body),c=s.live.corridorLab||{},j=s.live.jointLab||{};
        return {cost,harvest,energy:s.energy,reserve:s.live.reserve,distance:s.live.nav.distance-source.live.nav.distance,cells:f.n,births:s.live.body.births-source.live.body.births,integratedMuscles:f.integratedMuscle,neuralCoverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,eligible:c.cycles||0,growthOpportunities:c.growth||0,threatenedPassages:c.threats||0,redirectedBirths:c.redirected||0,immediateOpen:c.preserved||0,laterOpen:c.openSamples||0,openRelativeBending:c.openBends||0,openJointBending:c.jointOpenBends||0,trackedLoss:c.lost||0,jointBends:j.bends||0,positiveCredit:c.positive||0,negativeCredit:c.negative||0,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const base=await run("baseline"),observer=await run("observe"),joint=await run("jointOnly"),rows=[];
      for(const mode of Object.keys(modes).filter(x=>x!=="baseline")){
        const on=mode==="observe"?observer:mode==="jointOnly"?joint:await run(mode),ref=mode==="combined"?joint:["observe","jointOnly"].includes(mode)?base:observer;
        for(const label of Object.keys(base))rows.push({label:modes[mode]+" · "+label,available:true,enabled:on[label],suppressed:ref[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:16,experiment:"release43-developmental-corridors-research",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six matched cycles per arm from tick "+at+". Corridor arms compare with observation only; combined compares with joints alone. No births means no growth opportunity. An open developmental passage is not a formed joint. Research only; no live-state write.";
    }catch(e){if(session===owner)status.textContent="Developmental corridor experiment stopped; shared organism unchanged: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>{if(el(id))el(id).disabled=false;});}
  });
  el("liveRemodelProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>{if(el(id))el(id).disabled=true;});
    const modes={baseline:"Canonical baseline",observe:"Observe tissue load",strict:"Strict expense",fixed:"Fixed objective",adaptive:"Adaptive objective",guarded:"Matched budget & function",isofunctional:"Exact biological-state guard"};
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,harvest=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          status.textContent=modes[mode]+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          s=R.step(s,{improvements:R.remodelExperimentPolicy(s,mode)});
          cost+=s.live.lastCost;harvest+=s.live.lastHarvest;
        }
        const f=B.inspect(s.live.body),c=s.live.remodelLab||{};
        return {cost,harvest,energy:s.energy,reserve:s.live.reserve,distance:s.live.nav.distance-source.live.nav.distance,cells:f.n,integratedMuscles:f.integratedMuscle,neuralCoverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,pressure:f.pressure,eligible:c.cycles||0,proposals:c.proposals||0,applied:c.applied||0,budgetChecks:c.budgetChecks||0,budgetAccepted:c.budgetAccepted||0,functionRejected:c.functionRejected||0,budgetRejected:c.budgetRejected||0,directCostDelta:c.costDelta||0,matchedCostDelta:c.matchedCostDelta||0,pressureGain:c.pressureGain||0,remodelMovement:c.movement||0,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const base=await run("baseline"),observer=await run("observe"),rows=[];
      for(const mode of Object.keys(modes).filter(x=>x!=="baseline")){
        const on=mode==="observe"?observer:await run(mode),ref=mode==="observe"?base:observer;
        for(const label of Object.keys(base))rows.push({label:modes[mode]+" · "+label,available:true,enabled:on[label],suppressed:ref[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(/directCostDelta|matchedCostDelta|remodelMovement/.test(label)?9:4),suppressed.toFixed(/directCostDelta|matchedCostDelta|remodelMovement/.test(label)?9:4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:17,experiment:"release44-tissue-remodeling-research",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six matched cycles per arm from tick "+at+". Research clones only; no shared-state write or AI calls. Guarded arms use additional local CPU and compare actual charged cost and function against an ordinary cycle. A retained rearrangement is not proof of improved locomotion or long-term preservation.";
    }catch(e){if(session===owner)status.textContent="Tissue remodeling experiment stopped; shared organism unchanged: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>{if(el(id))el(id).disabled=false;});}
  });
  el("liveDifferentiationProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>{if(el(id))el(id).disabled=true;});
    const modes={baseline:"Canonical baseline",observe:"Observe tissue demand",renewal:"Paid renewal",adaptive:"Adaptive paid renewal",recycle:"Charged recycling",isofunctional:"Exact ECM-only change",horizon:"Eight-cycle exact forecast",profile:"Strain hardening",profileAdaptive:"Adaptive strain response",profileExact:"Exact strain response"};
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,harvest=0;
        for(let cycle=0;cycle<6;cycle++){
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          status.textContent=modes[mode]+" · "+(cycle+1)+"/6";
          await new Promise(resolve=>setTimeout(resolve,0));
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          s=R.step(s,{improvements:R.differentiationExperimentPolicy(s,mode)});
          cost+=s.live.lastCost;harvest+=s.live.lastHarvest;
        }
        const f=B.inspect(s.live.body),c=s.live.differentiationLab||{};
        return {cost,harvest,energy:s.energy,reserve:s.live.reserve,distance:s.live.nav.distance-source.live.nav.distance,cells:f.n,integratedMuscles:f.integratedMuscle,neuralCoverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,pressure:f.pressure,eligible:c.eligible||0,proposals:c.proposals||0,applied:c.applied||0,paidRenewalUnits:c.renews||0,recycledUnits:c.recycles||0,ligamentTrials:c.counts?.[0]||0,tendonTrials:c.counts?.[1]||0,cartilageTrials:c.counts?.[2]||0,addedModulus:c.coefficientGain||0,conversionFee:c.fee||0,matchedCostDelta:c.matchedCostDelta||0,profileCandidates:c.profileProposals||0,profileApplied:c.profileApplied||0,profileLoadGain:c.profileLoadGain||0,checks:c.checks||0,costRejected:c.costRejected||0,functionRejected:c.functionRejected||0,materialRejected:c.materialRejected||0,horizonRejected:c.horizonRejected||0,horizonCycles:c.horizonCycles||0,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const base=await run("baseline"),observer=await run("observe"),rows=[];
      for(const mode of Object.keys(modes).filter(x=>x!=="baseline")){
        const on=mode==="observe"?observer:await run(mode),ref=mode==="observe"?base:observer;
        for(const label of Object.keys(base))rows.push({label:modes[mode]+" · "+label,available:true,enabled:on[label],suppressed:ref[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:18,experiment:"release45-mechanobiological-differentiation-research",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Six matched cycles per arm from tick "+at+". Research clones only; no shared-state write or AI calls. Paid renewal changes actual connective density; passive profiles require measured load relief. The forward guard runs up to eight extra ordinary cycles per candidate on each clone. Local CPU increases; no long-term preservation or production approval is implied.";
    }catch(e){if(session===owner)status.textContent="Mechanobiological differentiation experiment stopped; shared organism unchanged: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>{if(el(id))el(id).disabled=false;});}
  });
  async function compareRegulation(economics){
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>{if(el(id))el(id).disabled=true;});
    const protectMotor=!!(economics&&el("liveEconomicsMotor")?.checked);
    const modes=economics?{baseline:"R40",integrated:"R47",economics:protectMotor?"R48 motor protection":"R48"}:{baseline:"R40",regulated:"Energy and growth",integrated:"Integrated development"};
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,harvest=0,coverage=0,gaps=0,started=performance.now();
        for(let cycle=0;cycle<12;cycle++){
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          status.textContent=modes[mode]+" · "+(cycle+1)+"/12";
          await new Promise(resolve=>setTimeout(resolve,0));
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          const flags=mode==="economics"?R.economicsPolicy(s):R.regulationPolicy(s,mode);
          s=R.step(s,{improvements:mode==="economics"&&protectMotor?{...flags,protectMotor}:flags});
          const reach=B.capabilities(s.live.body).cns.coverage;coverage+=reach;if(!reach)gaps++;
          cost+=s.live.lastCost;harvest+=s.live.lastHarvest;
        }
        const f=B.inspect(s.live.body);
        return {cost,harvest,meanReach:coverage/12,zeroReachCycles:gaps,energy:s.energy,reserve:s.live.reserve,stock:s.energy+s.live.reserve,
          births:s.live.body.births-source.live.body.births,cells:f.n,distance:s.live.nav.distance-source.live.nav.distance,
          muscles:f.integratedMuscle,neuralCoverage:f.cns.coverage,waste:f.waste,nutrients:f.nutrients,
          pollution:Math.max(0,...(s.live.hab?.pollution||[])),milliseconds:performance.now()-started};
      }
      const base=await run("baseline"),rows=[];
      for(const mode of Object.keys(modes).slice(1)){
        const on=await run(mode),ref=base;
        for(const label of Object.keys(base))rows.push({label:modes[mode]+" · "+label,available:true,enabled:on[label],suppressed:ref[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:19,experiment:protectMotor?"release48-motor-protection":economics?"release48-energy-neural-research":"release47-regulation-research",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Twelve matched cycles per arm from tick "+at+". Both variants are compared with Release 40. Results are local to this device. The shared organism is unchanged.";
    }catch(e){if(session===owner)status.textContent="Regulation experiment stopped; shared organism unchanged: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>{if(el(id))el(id).disabled=false;});}
  }
  el("liveRegulationProbe")?.addEventListener("click",()=>compareRegulation(false));
  el("liveEconomicsProbe")?.addEventListener("click",()=>compareRegulation(true));
  el("liveDevelopmentMemoryProbe")?.addEventListener("click",async()=>{
    if(!session||!state||improvementBusy)return;
    improvementBusy=true;
    const owner=session,source=structuredClone(state),at=source.tick,R=window.AriLifeRuntime,B=window.AriMorphogenesis;
    const ids=["liveOrganProbe","liveImprovementProbe","liveLocomotionProbe","livePhysicsProbe","liveSelectionProbe","liveBiomechProbe","liveIntrinsicProbe","liveJointProbe","liveCorridorProbe","liveRemodelProbe","liveDifferentiationProbe","liveDevelopmentMemoryProbe","liveEconomicsProbe","liveRegulationProbe"],status=el("liveProbeStatus"),target=el("liveOrganProbeRows");
    ids.forEach(id=>{if(el(id))el(id).disabled=true;});
    const modes={baseline:"Canonical baseline",horizon:"R45 material horizon",materialRecord:"Material memory record",materialRecall:"Material memory recall",materialExplore:"Material memory exploration",profileExact:"R45 exact strain response",profileRecord:"Profile memory record",profileRecall:"Profile memory recall",profileExplore:"Profile memory exploration"};
    try{
      async function run(mode){
        let s=structuredClone(source),cost=0,harvest=0,started=performance.now();
        for(let cycle=0;cycle<12;cycle++){
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          status.textContent=modes[mode]+" · "+(cycle+1)+"/12";
          await new Promise(resolve=>setTimeout(resolve,0));
          if(session!==owner)throw Error("Owner session changed; disposable experiment stopped.");
          const memory=window.AriOrganogenesis.developmentalMemory.modes.includes(mode);s=R.step(s,{improvements:memory?R.developmentalMemoryPolicy(s,mode):R.differentiationExperimentPolicy(s,mode)});
          cost+=s.live.lastCost;harvest+=s.live.lastHarvest;
        }
        const f=B.inspect(s.live.body),d=s.live.differentiationLab||{},m=s.live.developmentMemoryLab||{};
        return {cost,harvest,energy:s.energy,reserve:s.live.reserve,distance:s.live.nav.distance-source.live.nav.distance,cells:f.n,integratedMuscles:f.integratedMuscle,neuralCoverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,pressure:f.pressure,recorded:m.recorded||0,noLoad:m.noLoad||0,entries:m.entries?.length||0,exactHits:m.exactHits||0,contextHits:m.groupHits||0,deferred:m.deferred||0,suppressed:m.suppressed||0,revisited:m.revisited||0,alternatives:m.alternatives||0,preferred:m.preferred||0,provisional:m.provisional||0,confirmed:m.confirmed||0,unconfirmed:m.unconfirmed||0,matchedChecks:d.checks||0,horizonCycles:d.horizonCycles||0,cycleEvaluations:12+(d.checks||0)+2*(d.horizonCycles||0),materialAccepted:d.applied||0,profileAccepted:d.profileApplied||0,matchedCostDelta:d.matchedCostDelta||0,memoryBytes:s.live.developmentMemoryLab?JSON.stringify(m).length:0,localSeconds:(performance.now()-started)/1000,cloud:R.autonomousStatus(s).cloudRequests-R.autonomousStatus(source).cloudRequests};
      }
      const base=await run("baseline"),material=await run("horizon"),profile=await run("profileExact"),rows=[];
      for(const mode of Object.keys(modes).filter(x=>x!=="baseline")){
        const on=mode==="horizon"?material:mode==="profileExact"?profile:await run(mode),ref=mode==="horizon"||mode==="profileExact"?base:mode.startsWith("material")?material:profile;
        for(const label of Object.keys(base))rows.push({label:modes[mode]+" · "+label,available:true,enabled:on[label],suppressed:ref[label]});
      }
      if(session!==owner)return;
      target.replaceChildren();
      for(const {label,enabled,suppressed} of rows){const row=document.createElement("tr");for(const value of [label,enabled.toFixed(4),suppressed.toFixed(4)]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}target.append(row);}
      probeHistory=[{at:Date.now(),tick:at,modelRevision:19,experiment:"release46-adaptive-developmental-memory-research",rows},...probeHistory].slice(0,20);
      try{localStorage.setItem("arixp.owner.life.probes.v1:"+owner.id,JSON.stringify(probeHistory));}catch{}
      status.textContent="Twelve matched cycles per arm from tick "+at+". Record arms observe R45 without interference; recall defers redundant same-context trials, exploration may select another safe candidate. Every attempted change still faces R45 guards. Local clone computation only; no shared-state write or paid AI request.";
    }catch(e){if(session===owner)status.textContent="Developmental memory experiment stopped; shared organism unchanged: "+e.message;}
    finally{improvementBusy=false;if(session===owner)ids.forEach(id=>{if(el(id))el(id).disabled=false;});}
  });
  el("liveRestoreFunction").addEventListener("click",()=>session?.isolate(0));
  ["liveCommContact","liveCommResources","liveCommRecovery","liveCommCue"].forEach((id,i)=>el(id).addEventListener("click",()=>session?.respond(i+1)));
  el("liveCommTrial").addEventListener("click",()=>session?.communicationTrial(true));
  el("liveCommStopTrial").addEventListener("click",()=>session?.communicationTrial(false));
  el("liveScarcity").addEventListener("click",()=>{if(session&&window.confirm("Apply scarcity to your shared living Ari for 12 active cycles (duration depends on clock speed)? The normal environment returns automatically."))session.challenge("scarcity");});
  el("liveShift").addEventListener("click",()=>{if(session&&window.confirm("Change your shared Ari's resource locations for 12 active cycles?"))session.challenge("shift");});
  el("liveRestore").addEventListener("click",()=>session?.challenge("stable"));
  el("liveContact").addEventListener("click",()=>{session?.touch();el("liveCanvas").dispatchEvent(new Event("ari-life-pulse"));});
  el("liveSync").addEventListener("click",()=>session?.sync());
  el("liveExport").addEventListener("click",()=>{
    if(!session||!state)return;const payload={exportedAt:Date.now(),runtimeVersion:window.AriLifeRuntime.VERSION,origin:"live-shared-organism",state};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="ari-live-organism.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  function report(){return session&&state?window.AriLabReport.liveReport(session.getState(),session.getStatus(),probeHistory,session.clockReport()):null;}
  window.AriLiveLab=Object.freeze({unlock,lock,report});
})();
